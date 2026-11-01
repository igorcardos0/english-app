"use server";

import { redirect } from "next/navigation";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { getSessionUser, requireUser } from "@/lib/auth/dal";
import {
  GENERIC_ERROR_MESSAGE,
  chatSuspendedMessage,
  dbErrorCode,
  translateDbError,
} from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

import { CHAT_REPORT_TEXT, toDbChatReport } from "./report-reasons";
import { chatReportSchema, chatUnreadSchema, personIdSchema } from "./schema";
import { MAX_ROOMS_QUERIED, isUuid } from "./types";
import { UNREAD_CAP, othersFilter, roomsWithPossibleUnread } from "./unread";

export type ChatActionResult = { ok: true } | { ok: false; message: string };
export type ChatReportResult =
  { ok: true } | { ok: false; reason: "duplicate" | "error"; message: string };

/** Abrir DM (contrato §7: "Não é possível conversar com esta pessoa."). */
const DM_OPEN_TEXT: Readonly<Record<string, string>> = Object.freeze({
  DM_UNAVAILABLE: "Não é possível conversar com esta pessoa.",
  DM_DAILY_LIMIT: "Você já iniciou muitas conversas hoje. Tente amanhã.",
  DM_SELF: "Você não pode conversar com você mesmo.",
});

/**
 * "Enviar mensagem" no perfil público: `requireUser()` → Zod → `get_or_create_direct_room` → `/chat/dm/<id>`.
 * Erros traduzidos (DM_UNAVAILABLE não revela bloqueio); suspensão com a data; conta banida → /conta-bloqueada.
 */
export async function startDirectMessageAction(input: unknown): Promise<ChatActionResult> {
  const user = await requireUser();
  const parsed = personIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE };

  let roomId: string | null = null;
  let banned = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_or_create_direct_room", {
      p_other: parsed.data.personId,
    });
    if (error) {
      banned = isAccountBanned(error);
      if (!banned) {
        const code = dbErrorCode(error);
        if (code === "CHAT_SUSPENDED") {
          const { data: me } = await supabase
            .from("profiles")
            .select("suspended_until")
            .eq("id", user.id)
            .maybeSingle();
          return { ok: false, message: chatSuspendedMessage(me?.suspended_until) };
        }
        return {
          ok: false,
          message: (code && DM_OPEN_TEXT[code]) ?? translateDbError(error),
        };
      }
    } else if (typeof data === "string") {
      roomId = data;
    }
  } catch {
    return { ok: false, message: GENERIC_ERROR_MESSAGE };
  }
  // Fora do try: `handleAccountBanned()` e `redirect()` lançam para o Next.
  if (banned) await handleAccountBanned();
  if (!roomId) return { ok: false, message: GENERIC_ERROR_MESSAGE };
  redirect(`/chat/dm/${roomId}`);
}

/** Denunciar mensagem (`report_message`) ou pessoa (`report_user`) — chat.md › Denunciar. */
export async function reportChatAction(input: unknown): Promise<ChatReportResult> {
  await requireUser();
  const parsed = chatReportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "error",
      message: parsed.error.issues[0]?.message ?? GENERIC_ERROR_MESSAGE,
    };
  }
  const { target, targetId, reason, details } = parsed.data;
  const db = toDbChatReport(reason, details);

  let banned = false;
  try {
    const supabase = await createClient();
    const extra = db.details !== null ? { p_details: db.details } : {};
    const { error } =
      target === "message"
        ? await supabase.rpc("report_message", {
            p_message_id: targetId,
            p_reason: db.reason,
            ...extra,
          })
        : await supabase.rpc("report_user", { p_user_id: targetId, p_reason: db.reason, ...extra });
    if (error) {
      banned = isAccountBanned(error);
      if (!banned) {
        if (dbErrorCode(error) === "ALREADY_REPORTED") {
          return {
            ok: false,
            reason: "duplicate",
            message:
              target === "message"
                ? CHAT_REPORT_TEXT.duplicateMessage
                : CHAT_REPORT_TEXT.duplicateUser,
          };
        }
        return { ok: false, reason: "error", message: translateDbError(error) };
      }
    }
  } catch {
    return { ok: false, reason: "error", message: CHAT_REPORT_TEXT.network };
  }
  if (banned) await handleAccountBanned();
  return { ok: true };
}

/** Bloquear (chat.md › Bloquear): `insert` em `blocks` (RLS do dono). Já bloqueado (`23505`) = sucesso. */
export async function blockPersonAction(input: unknown): Promise<ChatActionResult> {
  const user = await requireUser();
  const parsed = personIdSchema.safeParse(input);
  if (!parsed.success || parsed.data.personId === user.id) {
    return { ok: false, message: GENERIC_ERROR_MESSAGE };
  }
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("blocks")
      .insert({ blocker_id: user.id, blocked_id: parsed.data.personId });
    if (error && error.code !== "23505") return { ok: false, message: translateDbError(error) };
  } catch {
    return { ok: false, message: GENERIC_ERROR_MESSAGE };
  }
  return { ok: true };
}

export type ChatUnreadResult =
  { ok: true; total: number; perRoom: Record<string, number> } | { ok: false };

/**
 * Não lidas deste aparelho (badge do header/trilho, lista e card do Início). Roda no servidor para o cliente
 * Supabase de navegador (supabase-js + Realtime, ~68 KB gzip) só entrar nas rotas de sala. Sem sessão ou com erro
 * → `{ ok: false }` (o badge fica como está; sem redirect numa consulta de fundo).
 */
export async function getChatUnreadAction(input: unknown): Promise<ChatUnreadResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false };
  const parsed = chatUnreadSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    const supabase = await createClient();
    const [roomsResult, blocksResult] = await Promise.all([
      supabase.rpc("get_my_chat_rooms"),
      supabase.from("blocks").select("blocked_id").eq("blocker_id", user.id).limit(1000),
    ]);
    if (roomsResult.error || !Array.isArray(roomsResult.data)) return { ok: false };
    const rooms = roomsResult.data
      .filter((row) => isUuid(row.room_id))
      .map((row) => ({ id: row.room_id, kind: row.kind, lastMessageAt: row.last_message_at }));
    const blocked = (blocksResult.data ?? []).map((row) => row.blocked_id);
    const candidates = roomsWithPossibleUnread(rooms, parsed.data.seen, parsed.data.baseline).slice(
      0,
      MAX_ROOMS_QUERIED,
    );
    const counts = await Promise.all(
      candidates.map(async ({ room, since }) => {
        let query = supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("room_id", room.id)
          .is("deleted_at", null)
          .or(othersFilter(user.id, room.kind === "direct" ? [] : blocked));
        if (since) query = query.gt("created_at", since);
        const { count } = await query;
        return [room.id, Math.min(count ?? 0, UNREAD_CAP)] as const;
      }),
    );
    const perRoom = Object.fromEntries(counts.filter(([, n]) => n > 0));
    const total = Object.values(perRoom).reduce((sum, n) => sum + n, 0);
    return { ok: true, total, perRoom };
  } catch {
    return { ok: false };
  }
}

/** Desbloquear: `delete` em `blocks` (RLS do dono). Já desbloqueado = sucesso. */
export async function unblockPersonAction(input: unknown): Promise<ChatActionResult> {
  const user = await requireUser();
  const parsed = personIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: GENERIC_ERROR_MESSAGE };
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("blocks")
      .delete()
      .eq("blocker_id", user.id)
      .eq("blocked_id", parsed.data.personId);
    if (error) return { ok: false, message: translateDbError(error) };
  } catch {
    return { ok: false, message: GENERIC_ERROR_MESSAGE };
  }
  return { ok: true };
}
