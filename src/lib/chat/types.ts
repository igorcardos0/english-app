/**
 * Tipos e constantes do chat (RF-12, ADR-006) — módulo puro (sem React, sem Zod), usado no servidor e no navegador.
 */
export type RoomKind = "general" | "class" | "direct";

/** Mensagem como a UI usa. `status`/`clientId` só existem na bolha otimista (ainda sem linha no banco). */
export type ChatMessage = {
  id: string;
  roomId: string;
  senderId: string | null;
  body: string;
  createdAt: string;
  deletedAt: string | null;
  status?: "sending" | "failed";
  clientId?: string;
  /** `client_id` gravado com a mensagem (só no eco do Realtime): casa o eco com a bolha otimista da mesma mensagem. */
  echoOf?: string;
};

/** Linha de `public.messages` (colunas de `MESSAGE_COLUMNS`). */
export type MessageRow = {
  id: string;
  room_id: string;
  sender_id: string | null;
  body: string;
  created_at: string;
  deleted_at: string | null;
  /** Só vem no payload do Realtime (fora de `MESSAGE_COLUMNS`). */
  client_id?: string | null;
};

export type PublicProfile = { id: string; displayName: string; avatarKey: string };

/** Colunas lidas de `messages` (nunca `deleted_by`, que é do admin). */
export const MESSAGE_COLUMNS = "id, room_id, sender_id, body, created_at, deleted_at";

/** Página de mensagens (carga inicial e "Carregar mais antigas"). */
export const PAGE_SIZE = 50;

/** Limite de caracteres (`settings.chat_max_length`, padrão 500). O contador aparece a partir de 400. */
export const MESSAGE_MAX_LENGTH = 500;
export const COUNTER_FROM = 400;

/** Busca de pessoas ("Nova mensagem privada"): termo de 2 a 40 caracteres (`search_public_profiles`). */
export const PEOPLE_SEARCH_MIN = 2;
export const PEOPLE_SEARCH_MAX = 40;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function fromRow(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    roomId: row.room_id,
    senderId: row.sender_id,
    body: row.body,
    createdAt: row.created_at,
    deletedAt: row.deleted_at,
    ...(row.client_id ? { echoOf: row.client_id } : {}),
  };
}

/** Linha vinda do Realtime (`payload.new`): confere a forma antes de usar (dado externo). */
export function toMessageRow(value: unknown): MessageRow | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    !isUuid(v.id) ||
    !isUuid(v.room_id) ||
    !(v.sender_id === null || isUuid(v.sender_id)) ||
    typeof v.body !== "string" ||
    typeof v.created_at !== "string" ||
    !(v.deleted_at === null || v.deleted_at === undefined || typeof v.deleted_at === "string")
  ) {
    return null;
  }
  return {
    id: v.id,
    room_id: v.room_id,
    sender_id: v.sender_id,
    body: v.body,
    created_at: v.created_at,
    deleted_at: (v.deleted_at as string | null | undefined) ?? null,
    ...(isUuid(v.client_id) ? { client_id: v.client_id } : {}),
  };
}

/** Microcopy do chat (docs/design/ux/chat.md › Sala; nomes acessíveis do contrato O3-FE-03 §7). */
export const CHAT_TEXT = Object.freeze({
  composerLabel: "Mensagem",
  composerPlaceholder: "Write in English…",
  send: "Enviar mensagem",
  sending: "Enviando…",
  failed: "Não enviada. Toque para tentar de novo.",
  removed: "Mensagem removida pela moderação",
  removedPreview: "Mensagem removida",
  removedUser: "usuário removido",
  you: "Você",
  loadOlder: "Carregar mais antigas",
  beginning: "Este é o começo da conversa.",
  reconnecting: "Reconectando ao chat…",
  connected: "Chat conectado.",
  offline: "Sem conexão. Sua mensagem fica aqui até voltar.",
  newMessages: "Novas mensagens",
  copied: "Texto copiado.",
  copyFailed: "Não deu para copiar o texto.",
  loadFailed: "Não deu para carregar as mensagens.",
  forbidden: "Você não participa desta conversa.",
  backToChat: "Voltar ao chat",
  englishOnly: "English only. Practice your English and be kind.",
});
