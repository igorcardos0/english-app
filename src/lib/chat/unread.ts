import type { ChatMessage, RoomKind } from "./types";

/**
 * Não lidas do chat — a fonte é o servidor (O3-DA-03 §D): `get_my_chat_rooms().unread_count` (mensagens visíveis,
 * não apagadas, de outras pessoas, depois do marco `chat_reads`; teto 100) e `mark_room_read(sala)` ao abrir a sala
 * e ao ler o que chegou com ela aberta. Módulo puro (servidor e navegador), sem armazenamento local.
 */

/** Teto da contagem por sala no banco: `100` significa "100 ou mais" e aparece como "99+". */
export const UNREAD_CAP = 100;

/** Chaves do modelo antigo (não lidas por aparelho, até a O3-FE-03). Só para limpar o localStorage de quem já usou. */
export const LEGACY_UNREAD_STORAGE_KEYS = Object.freeze([
  "bt-chat-last-seen",
  "bt-chat-baseline",
  "bt-chat-unread",
]);

/** Apaga as chaves do modelo antigo (sem armazenamento, não faz nada). */
export function clearLegacyUnreadStorage(): void {
  try {
    if (typeof window === "undefined") return;
    for (const key of LEGACY_UNREAD_STORAGE_KEYS) window.localStorage.removeItem(key);
  } catch {
    // sem armazenamento: nada a limpar
  }
}

/** Contagem da RPC → número exibível (inteiro, 0..UNREAD_CAP). */
export function normalizeUnread(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(Math.floor(value), UNREAD_CAP);
}

/** "99+" a partir de 100 (o teto do banco). */
export function badgeText(count: number): string {
  return count >= UNREAD_CAP ? "99+" : String(count);
}

/** "3 mensagens não lidas" / "1 mensagem não lida" / "99+ mensagens não lidas" (mesmo texto do Badge visível). */
export function unreadPhrase(count: number): string {
  if (count >= UNREAD_CAP) return "99+ mensagens não lidas";
  return count === 1 ? "1 mensagem não lida" : `${count} mensagens não lidas`;
}

/** Rótulo do IconButton do header (navegacao.md §3.1): "Chat" ou "Chat, 3 mensagens não lidas". */
export function chatButtonLabel(count: number): string {
  return count > 0 ? `Chat, ${unreadPhrase(count)}` : "Chat";
}

export type UnreadSnapshot = { at: number; total: number; perRoom: Record<string, number> };

/** Soma das salas (cada uma já limitada a 100). */
export function totalUnread(perRoom: Readonly<Record<string, number>>): number {
  return Object.values(perRoom).reduce((sum, n) => sum + n, 0);
}

/** Mapa sem a sala (aberta ou acabada de ler). Devolve o mesmo objeto quando a sala não está nele. */
export function withoutRoom(
  perRoom: Readonly<Record<string, number>>,
  roomId: string | null,
): Record<string, number> {
  if (!roomId || !(roomId in perRoom)) return perRoom as Record<string, number>;
  const next = { ...perRoom };
  delete next[roomId];
  return next;
}

/**
 * Separador "Novas mensagens" na abertura da sala: as `unreadCount` mensagens mais recentes que contam como não
 * lidas (de outras pessoas, não apagadas, remetente não bloqueado — o mesmo critério da RPC) entre as carregadas.
 * `count` é o valor do servidor (decide o salto para a 1ª não lida quando passa de 10).
 */
export function initialUnreadMarker(
  messages: readonly ChatMessage[],
  input: { unreadCount: number; myId: string; blockedIds: readonly string[] },
): { firstId: string; count: number } | null {
  if (input.unreadCount <= 0) return null;
  const blocked = new Set(input.blockedIds);
  const counted = messages.filter(
    (m) =>
      m.clientId === undefined &&
      m.deletedAt === null &&
      m.senderId !== input.myId &&
      !(m.senderId !== null && blocked.has(m.senderId)),
  );
  const unread = counted.slice(-Math.min(input.unreadCount, counted.length));
  const first = unread[0];
  return first ? { firstId: first.id, count: input.unreadCount } : null;
}

/** Sala no card do Início ("sala geral", "sala da turma", "conversa com Ana"). */
export function roomPhrase(room: { kind: RoomKind; title: string }): string {
  if (room.kind === "general") return "sala geral";
  if (room.kind === "class") return "sala da turma";
  return `conversa com ${room.title}`;
}
