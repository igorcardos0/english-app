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
import { chatReportSchema, peopleSearchSchema, personIdSchema } from "./schema";
import { isUuid } from "./types";
import { normalizeUnread } from "./unread";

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

export type ChatUnreadResult = { ok: true; perRoom: Record<string, number> } | { ok: false };

/**
 * Não lidas por sala, do servidor (`get_my_chat_rooms().unread_count`, teto 100 = "99+"): badge do header/trilho,
 * lista e card do Início. Roda no servidor para o cliente Supabase de navegador (supabase-js + Realtime, ~68 KB gzip)
 * só entrar nas rotas de sala. Sem sessão, conta banida ou erro → `{ ok: false }` (o badge fica como está; sem
 * redirect numa consulta de fundo). Só salas com não lidas entram no mapa.
 */
export async function getChatUnreadAction(): Promise<ChatUnreadResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_my_chat_rooms");
    if (error || !Array.isArray(data)) return { ok: false };
    const perRoom: Record<string, number> = {};
    for (const row of data) {
      const count = normalizeUnread(row.unread_count);
      if (isUuid(row.room_id) && count > 0) perRoom[row.room_id] = count;
    }
    return { ok: true, perRoom };
  } catch {
    return { ok: false };
  }
}

export type PersonSearchHit = { id: string; displayName: string; avatarKey: string };
export type PeopleSearchResult = { ok: true; people: PersonSearchHit[] } | { ok: false };

/** Resultados por busca ("Nova mensagem privada" — chat.md: até 20). */
const SEARCH_LIMIT = 20;

/**
 * "Nova mensagem privada" (chat.md › Iniciar DM): `search_public_profiles` (nome contém o termo, sem acento/caixa;
 * só id, nome e avatar; sem o próprio aluno, banidos e bloqueios nos dois sentidos — O3-DA-03 L7). Termo de 2 a 40
 * caracteres validado aqui antes da RPC. Conta banida → /conta-bloqueada.
 */
export async function searchPeopleAction(input: unknown): Promise<PeopleSearchResult> {
  await requireUser();
  const parsed = peopleSearchSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  let rows: { id: string; display_name: string; avatar_key: string }[] = [];
  let banned = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("search_public_profiles", {
      p_query: parsed.data.query,
      p_limit: SEARCH_LIMIT,
    });
    if (error) {
      banned = isAccountBanned(error);
      if (!banned) return { ok: false };
    }
    rows = data ?? [];
  } catch {
    return { ok: false };
  }
  if (banned) await handleAccountBanned();
  return {
    ok: true,
    people: rows
      .filter((row) => isUuid(row.id))
      .map((row) => ({ id: row.id, displayName: row.display_name, avatarKey: row.avatar_key })),
  };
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
