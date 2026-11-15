import "server-only";

import { isAllowedPushEndpoint, isValidAuthKey, isValidP256dh } from "./endpoint";

/**
 * Envio do lembrete diário de sequência (RF-14, ADR-008, SR-FE-20/21). Lógica pura com dependências injetadas
 * (a rota monta o cliente admin e o `web-push`; os testes usam fakes). Nada aqui loga endpoint, chave ou id.
 */

/** Payload genérico, sem dado pessoal (T-PUSH-06): nada de nome, XP ou tamanho da sequência. */
export const REMINDER_PAYLOAD = Object.freeze({
  title: "BitEnglish",
  body: "Sua sequência está esperando! Uma partida rápida mantém o fogo aceso.",
  url: "/inicio",
  tag: "streak-reminder",
});

/** ~12 h: depois disso o lembrete do dia perde o sentido (o serviço de push descarta). */
export const REMINDER_TTL_SECONDS = 12 * 60 * 60;
export const SEND_TIMEOUT_MS = 10_000;
export const SEND_CONCURRENCY = 10;
/** Teto de inscrições processadas por execução (5 por aluno no banco; folga para ~1.000 alunos). */
export const MAX_TARGETS_PER_RUN = 5_000;

export type ReminderTarget = {
  subscriptionId: string;
  endpoint: string;
  p256dh: string;
  authKey: string;
};

export type SendResult = { ok: true } | { ok: false; statusCode: number | null };

/** Resultado do envio por inscrição: vai inteiro para `record_push_results` numa única chamada. */
export type PushResults = {
  /** Enviadas com sucesso → `last_success_at = now()` e `failure_count = 0`. */
  ok: readonly string[];
  /** Falha transitória (rede, 5xx, fora da allow-list) → `failure_count + 1`; ≥ 5 é expurgada no banco. */
  failed: readonly string[];
  /** 404/410 do serviço de push → a inscrição é apagada. */
  gone: readonly string[];
};

/** Teto de ids somados por chamada de `record_push_results` (acima disso a RPC responde INVALID_ARGUMENT). */
export const RECORD_RESULTS_MAX_IDS = 10_000;

export type ReminderDeps = {
  claimTargets(): Promise<ReminderTarget[]>;
  send(target: ReminderTarget, payload: string): Promise<SendResult>;
  /** Grava o resultado do envio (a rota chama `record_push_results`; a secret key não escreve em tabela). */
  recordResults(results: PushResults): Promise<void>;
};

export type ReminderSummary = {
  targets: number;
  sent: number;
  removed: number;
  failed: number;
  skipped: number;
};

/** Linha crua de `claim_streak_reminder_targets` → alvo (formato inesperado é descartado). */
export function toReminderTarget(row: unknown): ReminderTarget | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  if (typeof r.subscription_id !== "string") return null;
  if (typeof r.endpoint !== "string" || typeof r.p256dh !== "string") return null;
  if (typeof r.auth_key !== "string") return null;
  return {
    subscriptionId: r.subscription_id,
    endpoint: r.endpoint,
    p256dh: r.p256dh,
    authKey: r.auth_key,
  };
}

/** Executa `worker` sobre `items` com no máximo `limit` em paralelo. */
export async function mapWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next];
      next += 1;
      if (item !== undefined) await worker(item);
    }
  });
  await Promise.all(runners);
}

/**
 * Divide o resultado em lotes de no máximo `max` ids somados, na ordem gone → failed → ok. Com o teto de alvos por
 * execução (5.000) sempre sai um lote só; a divisão só protege contra uma mudança futura do teto.
 */
export function chunkPushResults(
  results: PushResults,
  max: number = RECORD_RESULTS_MAX_IDS,
): PushResults[] {
  const total = results.ok.length + results.failed.length + results.gone.length;
  if (total <= max) return [results];
  const tagged = [
    ...results.gone.map((id) => ["gone", id] as const),
    ...results.failed.map((id) => ["failed", id] as const),
    ...results.ok.map((id) => ["ok", id] as const),
  ];
  const batches: PushResults[] = [];
  for (let start = 0; start < tagged.length; start += max) {
    const slice = tagged.slice(start, start + max);
    batches.push({
      ok: slice.filter(([kind]) => kind === "ok").map(([, id]) => id),
      failed: slice.filter(([kind]) => kind === "failed").map(([, id]) => id),
      gone: slice.filter(([kind]) => kind === "gone").map(([, id]) => id),
    });
  }
  return batches;
}

/**
 * Reivindica os alvos do dia (atômico no banco: uma 2ª execução no mesmo dia não devolve ninguém), revalida cada
 * endpoint com a allow-list antes do POST, envia com concorrência limitada e grava o resultado de uma vez
 * (`recordResults` → `record_push_results`): 404/410 → apaga a inscrição; outra falha → `failure_count + 1`
 * (expurgo com ≥ 5); sucesso → `last_success_at` e `failure_count = 0`.
 */
export async function sendStreakReminders(deps: ReminderDeps): Promise<ReminderSummary> {
  const targets = (await deps.claimTargets()).slice(0, MAX_TARGETS_PER_RUN);
  const payload = JSON.stringify(REMINDER_PAYLOAD);
  const succeeded: string[] = [];
  const gone: string[] = [];
  const failed: string[] = [];
  let skipped = 0;

  await mapWithConcurrency(targets, SEND_CONCURRENCY, async (target) => {
    if (
      !isAllowedPushEndpoint(target.endpoint) ||
      !isValidP256dh(target.p256dh) ||
      !isValidAuthKey(target.authKey)
    ) {
      // Linha antiga fora da allow-list atual: nunca faz o POST (anti-SSRF); conta como falha.
      skipped += 1;
      failed.push(target.subscriptionId);
      return;
    }
    let result: SendResult;
    try {
      result = await deps.send(target, payload);
    } catch {
      result = { ok: false, statusCode: null };
    }
    if (result.ok) succeeded.push(target.subscriptionId);
    else if (result.statusCode === 404 || result.statusCode === 410)
      gone.push(target.subscriptionId);
    else failed.push(target.subscriptionId);
  });

  if (succeeded.length + failed.length + gone.length > 0) {
    await deps.recordResults({ ok: succeeded, failed, gone });
  }

  return {
    targets: targets.length,
    sent: succeeded.length,
    removed: gone.length,
    failed: failed.length - skipped,
    skipped,
  };
}
