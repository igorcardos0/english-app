import type { RoomKind } from "./types";

/**
 * Não lidas por aparelho (contrato O3-FE-03 §8 item 2: o banco não guarda leitura). Módulo puro de navegador:
 * - "bt-chat-last-seen": `{ [roomId]: ISO }` com o `created_at` da última mensagem vista em cada sala;
 * - "bt-chat-baseline": ISO do 1º uso do chat neste aparelho — salas coletivas nunca abertas contam a partir dele
 *   (não acende "9+" na sala geral no primeiro acesso); DMs nunca abertas contam desde o começo.
 * Toda leitura/escrita em try/catch: sem armazenamento, nada quebra (não lidas = 0).
 */
export const LAST_SEEN_STORAGE_KEY = "bt-chat-last-seen";
export const BASELINE_STORAGE_KEY = "bt-chat-baseline";
export const UNREAD_CACHE_KEY = "bt-chat-unread";
/** Cache do total (header, trilho, Início): no mínimo 60 s entre recontagens. */
export const UNREAD_CACHE_TTL_MS = 60_000;
/** Evento do navegador disparado quando uma sala é marcada como lida (o badge recalcula). */
export const UNREAD_CHANGED_EVENT = "bt-chat-unread-changed";
/** Contagem por sala para no "9+" (consulta `count` limitada). */
export const UNREAD_CAP = 10;
const MAX_ROOMS_STORED = 200;

export type SeenMap = Record<string, string>;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readSeenMap(): SeenMap {
  try {
    const raw = storage()?.getItem(LAST_SEEN_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const map: SeenMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && !Number.isNaN(Date.parse(value))) map[key] = value;
    }
    return map;
  } catch {
    return {};
  }
}

/** Base do aparelho (grava no 1º uso). */
export function readBaseline(now: number): string {
  const fallback = new Date(now).toISOString();
  try {
    const store = storage();
    const raw = store?.getItem(BASELINE_STORAGE_KEY);
    if (raw && !Number.isNaN(Date.parse(raw))) return raw;
    store?.setItem(BASELINE_STORAGE_KEY, fallback);
  } catch {
    // sem armazenamento: base = agora
  }
  return fallback;
}

/** Marca a sala como lida até `iso` (só avança). Avisa o badge. */
export function markRoomSeen(roomId: string, iso: string): void {
  try {
    const store = storage();
    if (!store) return;
    const map = readSeenMap();
    const previous = map[roomId];
    if (previous && Date.parse(previous) >= Date.parse(iso)) return;
    map[roomId] = iso;
    const entries = Object.entries(map)
      .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
      .slice(0, MAX_ROOMS_STORED);
    store.setItem(LAST_SEEN_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    dropRoomFromCache(store, roomId);
    window.dispatchEvent(new CustomEvent(UNREAD_CHANGED_EVENT, { detail: { roomId } }));
  } catch {
    // sem armazenamento: as não lidas deste aparelho ficam zeradas
  }
}

/** Tira a sala do total em cache (sem mexer na idade do cache). */
function dropRoomFromCache(store: Storage, roomId: string): void {
  const raw = store.getItem(UNREAD_CACHE_KEY);
  if (!raw) return;
  const parsed = JSON.parse(raw) as Partial<UnreadSnapshot>;
  if (!parsed.perRoom || typeof parsed.perRoom !== "object" || !(roomId in parsed.perRoom)) return;
  const perRoom = { ...parsed.perRoom };
  delete perRoom[roomId];
  const total = Object.values(perRoom).reduce((sum, n) => sum + (typeof n === "number" ? n : 0), 0);
  store.setItem(UNREAD_CACHE_KEY, JSON.stringify({ ...parsed, perRoom, total }));
}

/** A partir de quando contar não lidas na sala (`null` = desde o começo). */
export function unreadCutoff(
  room: { id: string; kind: RoomKind },
  seen: SeenMap,
  baseline: string,
): string | null {
  return seen[room.id] ?? (room.kind === "direct" ? null : baseline);
}

/** Salas que podem ter não lidas: a última mensagem é mais nova que o corte. */
export function roomsWithPossibleUnread<
  T extends { id: string; kind: RoomKind; lastMessageAt: string | null },
>(rooms: readonly T[], seen: SeenMap, baseline: string): { room: T; since: string | null }[] {
  const result: { room: T; since: string | null }[] = [];
  for (const room of rooms) {
    if (!room.lastMessageAt) continue;
    const since = unreadCutoff(room, seen, baseline);
    if (since === null || Date.parse(room.lastMessageAt) > Date.parse(since)) {
      result.push({ room, since });
    }
  }
  return result;
}

/** "9+" acima de 9. */
export function badgeText(count: number): string {
  return count > 9 ? "9+" : String(count);
}

/** "3 mensagens não lidas" / "1 mensagem não lida" / "9+ mensagens não lidas" (mesmo texto do Badge visível). */
export function unreadPhrase(count: number): string {
  if (count > 9) return "9+ mensagens não lidas";
  return count === 1 ? "1 mensagem não lida" : `${count} mensagens não lidas`;
}

/** Rótulo do IconButton do header (navegacao.md §3.1): "Chat" ou "Chat, 3 mensagens não lidas". */
export function chatButtonLabel(count: number): string {
  return count > 0 ? `Chat, ${unreadPhrase(count)}` : "Chat";
}

export type UnreadSnapshot = { at: number; total: number; perRoom: Record<string, number> };

export function readUnreadCache(now: number): UnreadSnapshot | null {
  try {
    const raw = storage()?.getItem(UNREAD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UnreadSnapshot>;
    if (
      typeof parsed.at !== "number" ||
      typeof parsed.total !== "number" ||
      !parsed.perRoom ||
      typeof parsed.perRoom !== "object"
    ) {
      return null;
    }
    if (now - parsed.at > UNREAD_CACHE_TTL_MS || parsed.at > now) return null;
    return { at: parsed.at, total: parsed.total, perRoom: parsed.perRoom };
  } catch {
    return null;
  }
}

export function writeUnreadCache(snapshot: UnreadSnapshot): void {
  try {
    storage()?.setItem(UNREAD_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignora
  }
}

/**
 * Filtro PostgREST dos remetentes que contam/aparecem para o aluno: não é ele mesmo e não está bloqueado por ele
 * (SR-FE-32). `sender_id` nulo ("usuário removido") conta. Ids passam pela checagem de uuid antes.
 */
export function othersFilter(myId: string, blockedIds: readonly string[]): string {
  const blocked = blockedIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const notBlocked = blocked.length > 0 ? `,sender_id.not.in.(${blocked.join(",")})` : "";
  return `sender_id.is.null,and(sender_id.neq.${myId}${notBlocked})`;
}
