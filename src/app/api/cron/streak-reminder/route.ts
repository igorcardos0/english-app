import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import { getServerEnv } from "@/lib/env";
import { isAuthorizedCronRequest } from "@/lib/push/cron-auth";
import {
  chunkPushResults,
  REMINDER_TTL_SECONDS,
  SEND_TIMEOUT_MS,
  sendStreakReminders,
  toReminderTarget,
  type ReminderDeps,
  type ReminderSummary,
} from "@/lib/push/reminder";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/cron/streak-reminder — lembrete diário de sequência (Vercel Cron, 22:00 UTC = 19:00 de Brasília).
 * SR-FE-19: só `Authorization: Bearer <CRON_SECRET>` (SHA-256 + timingSafeEqual; 401 em qualquer outro caso).
 * SR-FE-20: `claim_streak_reminder_targets()` e `record_push_results()` com a secret key (só RPCs — contrato §2.2),
 * payload genérico, TTL ~12 h, timeout de 10 s por envio, 404/410 apaga a inscrição (no banco, pela RPC).
 * Fora do matcher do proxy (sem redirect). Resposta só com contagens e `Cache-Control: no-store`.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" } as const;

function json(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** `{ok, failed, purged, gone}` da RPC; formato inesperado vira zeros (o log nunca leva o payload cru). */
function recordCounts(data: unknown): { ok: number; failed: number; purged: number; gone: number } {
  const r = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const n = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
  return { ok: n(r.ok), failed: n(r.failed), purged: n(r.purged), gone: n(r.gone) };
}

const EMPTY: ReminderSummary = { targets: 0, sent: 0, removed: 0, failed: 0, skipped: 0 };

export async function GET(request: NextRequest) {
  let env: ReturnType<typeof getServerEnv>;
  try {
    env = getServerEnv();
  } catch {
    return json({ error: "unauthorized" }, 401); // falha fechada: ambiente inválido nunca envia
  }
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), env.CRON_SECRET)) {
    return json({ error: "unauthorized" }, 401);
  }

  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    // Sem VAPID não há como assinar: nenhum alvo é reivindicado (ninguém perde o lembrete do dia).
    return json({ error: "push_not_configured", ...EMPTY }, 503);
  }

  // Import sob demanda: o `web-push` só carrega quando há o que enviar.
  // CJS (`module.exports = {…}`): a interop do Node/bundler expõe o objeto em `default`.
  const { default: webpush } = await import("web-push");
  const admin = createAdminClient();

  // O resultado do envio vai numa única RPC (`record_push_results`): a secret key não tem DML em tabela nenhuma
  // de `public` (O3-DA-03 L1). Se a RPC falhar, o envio já aconteceu: a resposta continua 200, mas a falha é contada
  // e registrada (sem endpoint, chave ou id — SR-FE-27).
  let bookkeepingFailed = 0;

  const deps: ReminderDeps = {
    async claimTargets() {
      const { data, error } = await admin.rpc("claim_streak_reminder_targets");
      if (error) throw new Error("claim_failed");
      return (Array.isArray(data) ? data : [])
        .map(toReminderTarget)
        .filter((t): t is NonNullable<typeof t> => t !== null);
    },
    async send(target, payload) {
      try {
        await webpush.sendNotification(
          { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.authKey } },
          payload,
          {
            TTL: REMINDER_TTL_SECONDS,
            timeout: SEND_TIMEOUT_MS,
            urgency: "normal",
            topic: "streak-reminder",
            vapidDetails: { subject, publicKey, privateKey },
          },
        );
        return { ok: true };
      } catch (error) {
        // WebPushError traz o status HTTP do serviço de push; rede/timeout não traz.
        const statusCode = (error as { statusCode?: unknown } | null)?.statusCode;
        return { ok: false, statusCode: typeof statusCode === "number" ? statusCode : null };
      }
    },
    async recordResults(results) {
      for (const batch of chunkPushResults(results)) {
        let outcome: { data: unknown; error: unknown };
        try {
          outcome = await admin.rpc("record_push_results", {
            p_ok: [...batch.ok],
            p_failed: [...batch.failed],
            p_gone: [...batch.gone],
          });
        } catch (thrown) {
          outcome = { data: null, error: thrown ?? "exception" };
        }
        if (outcome.error) {
          bookkeepingFailed += 1;
          continue;
        }
        // Só contagens no log ({ok, failed, purged, gone} = linhas afetadas); nunca ids.
        console.info("[cron] streak-reminder: record_push_results", recordCounts(outcome.data));
      }
    },
  };

  try {
    const summary = await sendStreakReminders(deps);
    if (bookkeepingFailed > 0) {
      console.error(`[cron] streak-reminder: record_push_results falhou (${bookkeepingFailed}x)`);
      return json({ ...summary, bookkeepingFailed }, 200);
    }
    return json({ ...summary }, 200);
  } catch {
    console.error("[cron] streak-reminder falhou"); // sem detalhe: nada de endpoint, chave ou id (SR-FE-27)
    return json({ error: "internal", ...EMPTY }, 500);
  }
}
