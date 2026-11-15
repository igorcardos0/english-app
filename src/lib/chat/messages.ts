import type { ChatMessage, RoomKind } from "./types";

/**
 * Lista de mensagens da sala aberta — funções puras (sem React). A lista fica sempre em ordem cronológica
 * (`created_at`, desempate por `id`), sem duplicatas por `id`.
 */
export function compareMessages(a: ChatMessage, b: ChatMessage): number {
  const ta = Date.parse(a.createdAt);
  const tb = Date.parse(b.createdAt);
  if (ta !== tb) return ta - tb;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function isLocal(message: ChatMessage): boolean {
  return message.clientId !== undefined;
}

function sameText(a: string, b: string): boolean {
  return a.trim() === b.trim();
}

/**
 * Junta mensagens vindas do banco (carga, paginação, Realtime, busca após reconexão) à lista atual:
 * - mesmo `id` → a versão nova substitui a antiga (ex.: UPDATE de `deleted_at`);
 * - eco da própria mensagem (Realtime antes da resposta do `insert`) → substitui a bolha otimista da mesma
 *   mensagem: pelo `client_id` (`echoOf`, também numa bolha "Não enviada" que na verdade foi gravada) ou, sem ele,
 *   a bolha "Enviando…" mais antiga com o mesmo texto. Nunca fica bolha duplicada.
 */
export function mergeMessages(
  current: readonly ChatMessage[],
  incoming: readonly ChatMessage[],
  myId: string | null,
): ChatMessage[] {
  if (incoming.length === 0) return current as ChatMessage[];
  const byId = new Map(current.map((m) => [m.id, m]));
  let list = [...current];
  for (const message of incoming) {
    if (byId.has(message.id)) {
      list = list.map((m) => (m.id === message.id ? message : m));
    } else {
      const byClientId =
        message.echoOf !== undefined
          ? list.find((m) => m.clientId !== undefined && m.clientId === message.echoOf)
          : undefined;
      const optimistic =
        byClientId ??
        (myId !== null && message.senderId === myId
          ? list.find((m) => m.status === "sending" && sameText(m.body, message.body))
          : undefined);
      list = optimistic ? list.filter((m) => m !== optimistic) : list;
      list.push(message);
    }
    byId.set(message.id, message);
  }
  return list.sort(compareMessages);
}

/** UPDATE do Realtime: só troca a mensagem se ela já está carregada (não ressuscita mensagem fora da janela). */
export function applyUpdate(current: readonly ChatMessage[], updated: ChatMessage): ChatMessage[] {
  if (!current.some((m) => m.id === updated.id)) return current as ChatMessage[];
  return current.map((m) => (m.id === updated.id ? updated : m));
}

/**
 * `client_id` de uma bolha (uuid v4): o mesmo valor vai em todo reenvio, e o banco ignora o 2º INSERT
 * (reenvio idempotente). `crypto.randomUUID` só existe em contexto seguro; fora dele, `getRandomValues`.
 */
export function newClientId(): string {
  const c = typeof crypto !== "undefined" ? crypto : undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Bolha otimista "Enviando…" no fim da lista. */
export function addOptimistic(
  current: readonly ChatMessage[],
  input: { clientId: string; roomId: string; senderId: string; body: string; now: number },
): ChatMessage[] {
  const latest = current.at(-1);
  // Nunca antes da última recebida (o relógio do aparelho pode estar atrasado).
  const at = Math.max(input.now, latest ? Date.parse(latest.createdAt) + 1 : 0);
  return [
    ...current,
    {
      id: `local:${input.clientId}`,
      clientId: input.clientId,
      roomId: input.roomId,
      senderId: input.senderId,
      body: input.body,
      createdAt: new Date(at).toISOString(),
      deletedAt: null,
      status: "sending",
    },
  ];
}

/** Resposta do `insert`: a bolha otimista sai e entra a linha real (se o eco já chegou, só a otimista sai). */
export function confirmOptimistic(
  current: readonly ChatMessage[],
  clientId: string,
  saved: ChatMessage,
): ChatMessage[] {
  return mergeMessages(
    current.filter((m) => m.clientId !== clientId),
    [saved],
    null,
  );
}

export function setLocalStatus(
  current: readonly ChatMessage[],
  clientId: string,
  status: "sending" | "failed",
): ChatMessage[] {
  return current.map((m) => (m.clientId === clientId ? { ...m, status } : m));
}

export function removeLocal(current: readonly ChatMessage[], clientId: string): ChatMessage[] {
  return current.filter((m) => m.clientId !== clientId);
}

/** Mensagem mais antiga já vinda do banco (cursor de "Carregar mais antigas"). */
export function oldestPersisted(messages: readonly ChatMessage[]): ChatMessage | null {
  return messages.find((m) => !isLocal(m)) ?? null;
}

/** Mensagem mais recente já vinda do banco (base da busca do que se perdeu durante a reconexão). */
export function newestPersisted(messages: readonly ChatMessage[]): ChatMessage | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m && !isLocal(m)) return m;
  }
  return null;
}

/** Folga da busca pós-reconexão: cobre mensagem gravada com `created_at` anterior ao seu commit. */
export const CATCH_UP_MARGIN_MS = 10_000;

export function catchUpSince(messages: readonly ChatMessage[]): string | null {
  const newest = newestPersisted(messages);
  if (!newest) return null;
  return new Date(Date.parse(newest.createdAt) - CATCH_UP_MARGIN_MS).toISOString();
}

/**
 * Página de mensagens antigas buscada com `created_at <= cursor` (inclusive, para não perder empates no limite):
 * `hasMore` = a página veio cheia e trouxe algo novo; as repetidas somem no `mergeMessages`.
 */
export function olderPageResult(
  current: readonly ChatMessage[],
  page: readonly ChatMessage[],
  pageSize: number,
): { hasMore: boolean; fresh: ChatMessage[] } {
  const known = new Set(current.map((m) => m.id));
  const fresh = page.filter((m) => !known.has(m.id));
  return { hasMore: page.length >= pageSize && fresh.length > 0, fresh };
}

/**
 * SR-FE-32: nas salas geral e da turma, mensagens de quem o aluno bloqueou não aparecem. Na DM continuam
 * visíveis (a conversa fica só leitura).
 */
export function visibleMessages(
  messages: readonly ChatMessage[],
  kind: RoomKind,
  blockedIds: ReadonlySet<string>,
): ChatMessage[] {
  if (kind === "direct" || blockedIds.size === 0) return messages as ChatMessage[];
  return messages.filter((m) => m.senderId === null || !blockedIds.has(m.senderId));
}
