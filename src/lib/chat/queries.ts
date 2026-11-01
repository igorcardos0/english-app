import "server-only";

import { cache } from "react";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import {
  MAX_ROOMS_QUERIED,
  MESSAGE_COLUMNS,
  PAGE_SIZE,
  fromRow,
  isUuid,
  type ChatMessage,
  type MessageRow,
  type PublicProfile,
  type RoomKind,
} from "./types";
import { othersFilter } from "./unread";

/**
 * Leituras do chat no servidor (RSC). RLS vale sempre (chave publishable + sessão dos cookies).
 * Conta banida (`ACCOUNT_BANNED`) → `handleAccountBanned()` (fora de try/catch: termina com `redirect()`).
 */
export type RoomSummary = {
  id: string;
  kind: RoomKind;
  title: string;
  classId: string | null;
  otherUserId: string | null;
  otherDisplayName: string | null;
  otherAvatarKey: string | null;
  lastMessageAt: string | null;
};

export type RoomPreview = {
  senderId: string | null;
  body: string;
  deleted: boolean;
  createdAt: string;
};

export type ChatModeration = { suspendedUntil: string | null; reason: string | null };

export type MyClass = {
  id: string;
  name: string;
  emblemSymbol: string;
  emblemColor: string;
  roomId: string | null;
  members: number | null;
};

function isRoomKind(value: unknown): value is RoomKind {
  return value === "general" || value === "class" || value === "direct";
}

/** `get_my_chat_rooms()` — geral, turma e DMs (ordem do banco). `null` = erro de leitura. */
export const getMyChatRooms = cache(async (): Promise<RoomSummary[] | null> => {
  await requireUser();
  let rows: unknown[] = [];
  let banned = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_my_chat_rooms");
    if (error) {
      banned = isAccountBanned(error);
      if (!banned) return null;
    }
    rows = Array.isArray(data) ? data : [];
  } catch {
    return null;
  }
  if (banned) await handleAccountBanned();

  const rooms: RoomSummary[] = [];
  for (const raw of rows) {
    const r = raw as Record<string, unknown>;
    if (!isUuid(r.room_id) || !isRoomKind(r.kind)) continue;
    rooms.push({
      id: r.room_id,
      kind: r.kind,
      title: typeof r.title === "string" ? r.title : "",
      classId: isUuid(r.class_id) ? r.class_id : null,
      otherUserId: isUuid(r.other_user_id) ? r.other_user_id : null,
      otherDisplayName: typeof r.other_display_name === "string" ? r.other_display_name : null,
      otherAvatarKey: typeof r.other_avatar_key === "string" ? r.other_avatar_key : null,
      lastMessageAt: typeof r.last_message_at === "string" ? r.last_message_at : null,
    });
  }
  return rooms;
});

/** Pessoas que o aluno bloqueou (RLS: só as próprias linhas). Erro = lista vazia. */
export const getMyBlockedIds = cache(async (): Promise<string[]> => {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("blocks")
      .select("blocked_id")
      .eq("blocker_id", user.id)
      .limit(1000);
    if (error || !data) return [];
    return data.map((row) => row.blocked_id).filter(isUuid);
  } catch {
    return [];
  }
});

/** Bloqueios com data (página "Pessoas bloqueadas"), mais recentes primeiro. `null` = erro. */
export async function getMyBlocks(): Promise<{ personId: string; createdAt: string }[] | null> {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("blocks")
      .select("blocked_id, created_at")
      .eq("blocker_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error || !data) return null;
    return data.map((row) => ({ personId: row.blocked_id, createdAt: row.created_at }));
  } catch {
    return null;
  }
}

/** Nome e avatar de até 100 perfis (`get_public_profiles`); ausente = "usuário removido". `null` = erro. */
export async function getPublicProfiles(
  ids: readonly string[],
): Promise<Map<string, PublicProfile> | null> {
  const unique = [...new Set(ids.filter(isUuid))].slice(0, 100);
  if (unique.length === 0) return new Map();
  let banned = false;
  let rows: { id: string; display_name: string; avatar_key: string }[] = [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_public_profiles", { p_ids: unique });
    if (error) {
      banned = isAccountBanned(error);
      if (!banned) return null;
    }
    rows = data ?? [];
  } catch {
    return null;
  }
  if (banned) await handleAccountBanned();
  return new Map(
    rows.map((row) => [
      row.id,
      { id: row.id, displayName: row.display_name, avatarKey: row.avatar_key },
    ]),
  );
}

/** Suspensão do chat (D-A5): `profiles.suspended_until` (própria linha) + motivo da suspensão ativa (`bans`). */
export const getChatModeration = cache(async (): Promise<ChatModeration> => {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const { data: me } = await supabase
      .from("profiles")
      .select("suspended_until")
      .eq("id", user.id)
      .maybeSingle();
    const until = me?.suspended_until ?? null;
    if (!until || Date.parse(until) <= Date.now()) return { suspendedUntil: null, reason: null };
    const { data: ban } = await supabase
      .from("bans")
      .select("reason")
      .eq("user_id", user.id)
      .eq("kind", "suspension")
      .is("revoked_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { suspendedUntil: until, reason: ban?.reason ?? null };
  } catch {
    return { suspendedUntil: null, reason: null };
  }
});

/** Turma do aluno (nome, emblema, sala e nº de membros). `null` = sem turma (ou erro). */
export const getMyClass = cache(async (): Promise<MyClass | null> => {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const { data: membership } = await supabase
      .from("class_members")
      .select("class_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!membership?.class_id) return null;
    const classId = membership.class_id;
    const [classRes, roomRes, membersRes] = await Promise.all([
      supabase
        .from("classes")
        .select("id, name, emblem_symbol, emblem_color")
        .eq("id", classId)
        .maybeSingle(),
      supabase.from("chat_rooms").select("id").eq("class_id", classId).maybeSingle(),
      supabase
        .from("class_members")
        .select("user_id", { count: "exact", head: true })
        .eq("class_id", classId),
    ]);
    if (!classRes.data) return null;
    return {
      id: classRes.data.id,
      name: classRes.data.name,
      emblemSymbol: classRes.data.emblem_symbol,
      emblemColor: classRes.data.emblem_color,
      roomId: roomRes.data?.id ?? null,
      members: membersRes.count ?? null,
    };
  } catch {
    return null;
  }
});

/** Id da sala geral (única; RLS: qualquer aluno não banido). */
export const getGeneralRoomId = cache(async (): Promise<string | null> => {
  await requireUser();
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("chat_rooms")
      .select("id")
      .eq("kind", "general")
      .limit(1)
      .maybeSingle();
    return data?.id ?? null;
  } catch {
    return null;
  }
});

/**
 * DM pelo id: a sala existe, é `direct` e o aluno é participante (admin lê DMs alheias pela RLS, mas a UI do aluno
 * trata como "Você não participa desta conversa."). `otherUserId` nulo = a outra pessoa excluiu a conta.
 */
export async function getDirectRoom(
  roomId: string,
): Promise<{ status: "ok"; otherUserId: string | null } | { status: "forbidden" }> {
  const user = await requireUser();
  if (!isUuid(roomId)) return { status: "forbidden" };
  try {
    const supabase = await createClient();
    const [roomRes, membersRes] = await Promise.all([
      supabase.from("chat_rooms").select("id, kind").eq("id", roomId).maybeSingle(),
      supabase.from("chat_members").select("user_id").eq("room_id", roomId).limit(2),
    ]);
    if (!roomRes.data || roomRes.data.kind !== "direct") return { status: "forbidden" };
    const members = (membersRes.data ?? []).map((m) => m.user_id);
    if (!members.includes(user.id)) return { status: "forbidden" };
    return { status: "ok", otherUserId: members.find((id) => id !== user.id) ?? null };
  } catch {
    return { status: "forbidden" };
  }
}

/** Últimas 50 mensagens da sala, em ordem cronológica. `null` = erro de leitura. */
export async function getRecentMessages(
  roomId: string,
): Promise<{ messages: ChatMessage[]; hasMore: boolean } | null> {
  await requireUser();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(PAGE_SIZE);
    if (error || !data) return null;
    const rows = data as MessageRow[];
    return { messages: rows.map(fromRow).reverse(), hasMore: rows.length >= PAGE_SIZE };
  } catch {
    return null;
  }
}

/** Prévia da última mensagem de cada sala (`limit 1`, até 20 salas em paralelo), sem as de pessoas bloqueadas. */
export async function getRoomPreviews(
  rooms: readonly RoomSummary[],
  blockedIds: readonly string[],
): Promise<Record<string, RoomPreview>> {
  const user = await requireUser();
  const supabase = await createClient();
  const targets = rooms.filter((r) => r.lastMessageAt).slice(0, MAX_ROOMS_QUERIED);
  const filter = othersFilter(user.id, blockedIds);
  const results = await Promise.all(
    targets.map(async (room) => {
      try {
        let query = supabase
          .from("messages")
          .select("sender_id, body, created_at, deleted_at")
          .eq("room_id", room.id);
        // Próprias mensagens contam como prévia ("Você: …"); de bloqueados não (SR-FE-32), fora da DM.
        if (room.kind !== "direct" && blockedIds.length > 0) {
          query = query.or(`sender_id.eq.${user.id},${filter}`);
        }
        const { data } = await query
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!data) return null;
        const preview: RoomPreview = {
          senderId: data.sender_id,
          body: data.body,
          deleted: data.deleted_at !== null,
          createdAt: data.created_at,
        };
        return [room.id, preview] as const;
      } catch {
        return null;
      }
    }),
  );
  return Object.fromEntries(results.filter((r) => r !== null));
}

/** fast-talker: mensagens enviadas (`user_stats`) e se a conquista já existe (`user_achievements`). */
export async function getFastTalkerState(): Promise<{ messagesSent: number; unlocked: boolean }> {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const [stats, achievement] = await Promise.all([
      supabase.from("user_stats").select("messages_sent").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("user_achievements")
        .select("achievement_code")
        .eq("user_id", user.id)
        .eq("achievement_code", "fast-talker")
        .maybeSingle(),
    ]);
    return { messagesSent: stats.data?.messages_sent ?? 0, unlocked: Boolean(achievement.data) };
  } catch {
    return { messagesSent: 0, unlocked: true };
  }
}

/** Item da lista de salas (serializável para a folha cliente). */
export type ChatListRoom = {
  id: string;
  kind: RoomKind;
  href: string;
  title: string;
  avatarKey: string | null;
  removed: boolean;
  emblem: { symbol: string; color: string } | null;
  /** "Ana: Hi everyone!" · "Você: Thanks!" · "Mensagem removida" · null (sem mensagens). */
  preview: string | null;
  /** Hora da prévia. */
  previewAt: string | null;
  /** Última mensagem da sala (de qualquer pessoa): base das não lidas. */
  lastMessageAt: string | null;
};

export type ChatListData = {
  rooms: ChatListRoom[];
};

const PREVIEW_MAX = 80;

function truncate(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > PREVIEW_MAX ? `${line.slice(0, PREVIEW_MAX - 1)}…` : line;
}

/**
 * Lista de salas (chat.md › Lista): Geral, Minha turma, Privadas por última atividade. Prévia `limit 1` por sala
 * (até 20 em paralelo) com o nome do autor. `null` = erro de leitura (ErrorState).
 */
export const getChatListData = cache(async (): Promise<ChatListData | null> => {
  const user = await requireUser();
  const [rooms, blockedIds, myClass] = await Promise.all([
    getMyChatRooms(),
    getMyBlockedIds(),
    getMyClass(),
  ]);
  if (!rooms) return null;
  const previews = await getRoomPreviews(rooms, blockedIds);
  const senderIds = Object.values(previews)
    .map((p) => p.senderId)
    .filter((id): id is string => id !== null && id !== user.id);
  const names = (await getPublicProfiles(senderIds)) ?? new Map<string, PublicProfile>();

  const list: ChatListRoom[] = rooms.map((room) => {
    const p = previews[room.id];
    let preview: string | null = null;
    if (p) {
      const who =
        p.senderId === user.id
          ? "Você"
          : p.senderId
            ? (names.get(p.senderId)?.displayName ?? "Usuário removido")
            : "Usuário removido";
      preview = p.deleted ? "Mensagem removida" : `${who}: ${truncate(p.body)}`;
    }
    const isClass = room.kind === "class";
    return {
      id: room.id,
      kind: room.kind,
      href:
        room.kind === "general" ? "/chat/geral" : isClass ? "/chat/turma" : `/chat/dm/${room.id}`,
      title: room.kind === "direct" ? (room.otherDisplayName ?? "usuário removido") : room.title,
      avatarKey: room.otherAvatarKey,
      removed: room.kind === "direct" && room.otherUserId === null,
      emblem:
        isClass && myClass ? { symbol: myClass.emblemSymbol, color: myClass.emblemColor } : null,
      preview,
      previewAt: p?.createdAt ?? null,
      lastMessageAt: room.lastMessageAt,
    };
  });
  return { rooms: list };
});
