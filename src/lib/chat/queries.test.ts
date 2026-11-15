import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSupabaseFake,
  findQueries,
  hasOp,
  opsOf,
  p0001,
  type FakeQuery,
  type FakeResponse,
} from "@/lib/testing/supabase-fake";

vi.mock("server-only", () => ({}));

const ME = "11111111-1111-4111-8111-111111111111";
const ANA = "22222222-2222-4222-8222-222222222222";
const BLOCKED = "33333333-3333-4333-8333-333333333333";
const GENERAL = "44444444-4444-4444-8444-444444444444";
const CLASS_ROOM = "55555555-5555-4555-8555-555555555555";
const DM = "66666666-6666-4666-8666-666666666666";
const CLASS_ID = "77777777-7777-4777-8777-777777777777";
const DM_REMOVED = "88888888-8888-4888-8888-888888888888";
const PEDRO = "99999999-9999-4999-8999-999999999999";
const DM_EMPTY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
  createClient: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/auth/banned", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return {
    isAccountBanned: actual.isAccountBanned,
    handleAccountBanned: mocks.handleAccountBanned,
  };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const q = await import("./queries");

type Routes = Record<string, (query: FakeQuery) => FakeResponse | undefined>;
function route(routes: Routes): void {
  fake.onQuery((query) => routes[query.table]?.(query));
}

function room(overrides: Record<string, unknown>) {
  return {
    room_id: GENERAL,
    kind: "general",
    title: "Geral",
    class_id: null,
    other_user_id: null,
    other_display_name: null,
    other_avatar_key: null,
    last_message_at: "2026-11-01T12:00:00Z",
    last_message_preview: "Hi!",
    last_message_sender_id: ANA,
    unread_count: 0,
    ...overrides,
  };
}

beforeEach(() => {
  fake.reset();
  mocks.requireUser.mockReset().mockResolvedValue({ id: ME, email: null, aal: "aal1" });
  mocks.handleAccountBanned.mockClear();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
});

describe("getMyChatRooms", () => {
  it("maps rooms with preview, author and unread count, and drops rows with an invalid id or kind", async () => {
    fake.onRpc(() => ({
      data: [
        room({ unread_count: 3 }),
        room({
          room_id: DM,
          kind: "direct",
          title: 42,
          other_user_id: ANA,
          other_display_name: "Ana",
          other_avatar_key: "avatar-03",
          last_message_at: null,
          last_message_preview: null,
          last_message_sender_id: null,
        }),
        room({ room_id: "not-a-uuid" }),
        room({ room_id: CLASS_ROOM, kind: "group" }),
      ],
      error: null,
    }));
    await expect(q.getMyChatRooms()).resolves.toEqual([
      {
        id: GENERAL,
        kind: "general",
        title: "Geral",
        classId: null,
        otherUserId: null,
        otherDisplayName: null,
        otherAvatarKey: null,
        lastMessageAt: "2026-11-01T12:00:00Z",
        lastMessagePreview: "Hi!",
        lastMessageSenderId: ANA,
        unreadCount: 3,
      },
      {
        id: DM,
        kind: "direct",
        title: "",
        classId: null,
        otherUserId: ANA,
        otherDisplayName: "Ana",
        otherAvatarKey: "avatar-03",
        lastMessageAt: null,
        lastMessagePreview: null,
        lastMessageSenderId: null,
        unreadCount: 0,
      },
    ]);
    // Uma RPC só: nenhuma leitura de `messages` por sala (O3-FE-04 removeu o `limit 1` por sala).
    expect(fake.rpcCalls).toEqual([{ name: "get_my_chat_rooms", args: undefined }]);
    expect(findQueries(fake, "messages")).toHaveLength(0);
  });

  it("caps the unread count at 100 (99+) and treats invalid values as 0", async () => {
    fake.onRpc(() => ({
      data: [
        room({ unread_count: 150 }),
        room({ room_id: CLASS_ROOM, kind: "class", unread_count: -2 }),
        room({ room_id: DM, kind: "direct", unread_count: "7" }),
        room({ room_id: DM_EMPTY, kind: "direct", unread_count: 4.9 }),
      ],
    }));
    const rooms = await q.getMyChatRooms();
    expect(rooms?.map((r) => r.unreadCount)).toEqual([100, 0, 0, 4]);
  });

  it("drops a sender id that is not a uuid and a preview that is not text", async () => {
    fake.onRpc(() => ({
      data: [room({ last_message_sender_id: "system", last_message_preview: 12 })],
    }));
    const [only] = (await q.getMyChatRooms()) ?? [];
    expect(only).toMatchObject({ lastMessageSenderId: null, lastMessagePreview: null });
  });

  it("checks the session before reading", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(q.getMyChatRooms()).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("returns null on a read error or a network failure (ErrorState), never the raw error", async () => {
    fake.onRpc(() => ({ error: { code: "PGRST301", message: "JWT expired" } }));
    await expect(q.getMyChatRooms()).resolves.toBeNull();
    fake.onRpc(() => {
      throw new Error("fetch failed");
    });
    await expect(q.getMyChatRooms()).resolves.toBeNull();
    expect(mocks.handleAccountBanned).not.toHaveBeenCalled();
  });

  it("sends a banned account to /conta-bloqueada (ACCOUNT_BANNED)", async () => {
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(q.getMyChatRooms()).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
    expect(mocks.handleAccountBanned).toHaveBeenCalledTimes(1);
  });
});

describe("blocks", () => {
  it("getMyBlockedIds reads only my own rows (blocker_id = me), caps at 1000 and drops non-uuids", async () => {
    route({ blocks: () => ({ data: [{ blocked_id: BLOCKED }, { blocked_id: "x" }] }) });
    await expect(q.getMyBlockedIds()).resolves.toEqual([BLOCKED]);
    const [query] = findQueries(fake, "blocks");
    expect(opsOf(query)).toEqual(["select(blocked_id)", `eq(blocker_id,${ME})`, "limit(1000)"]);
  });

  it("getMyBlockedIds treats an error as an empty list", async () => {
    route({ blocks: () => ({ error: { code: "42501", message: "denied" } }) });
    await expect(q.getMyBlockedIds()).resolves.toEqual([]);
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getMyBlockedIds()).resolves.toEqual([]);
  });

  it("getMyBlocks lists my blocks, newest first, at most 100", async () => {
    route({
      blocks: () => ({ data: [{ blocked_id: BLOCKED, created_at: "2026-10-30T10:00:00Z" }] }),
    });
    await expect(q.getMyBlocks()).resolves.toEqual([
      { personId: BLOCKED, createdAt: "2026-10-30T10:00:00Z" },
    ]);
    const [query] = findQueries(fake, "blocks");
    expect(opsOf(query)).toEqual([
      "select(blocked_id, created_at)",
      `eq(blocker_id,${ME})`,
      'order(created_at,{"ascending":false})',
      "limit(100)",
    ]);
  });

  it("getMyBlocks returns null on error", async () => {
    route({ blocks: () => ({ error: { code: "500", message: "x" } }) });
    await expect(q.getMyBlocks()).resolves.toBeNull();
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getMyBlocks()).resolves.toBeNull();
  });
});

describe("getPublicProfiles", () => {
  it("dedupes, drops non-uuids and caps the RPC at 100 ids", async () => {
    const many = Array.from(
      { length: 150 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    );
    fake.onRpc(() => ({ data: [{ id: ANA, display_name: "Ana", avatar_key: "avatar-02" }] }));
    const map = await q.getPublicProfiles([ANA, ANA, "drop me", ...many]);
    expect(map).toEqual(new Map([[ANA, { id: ANA, displayName: "Ana", avatarKey: "avatar-02" }]]));
    const args = fake.rpcCalls[0]?.args as { p_ids: string[] };
    expect(fake.rpcCalls[0]?.name).toBe("get_public_profiles");
    expect(args.p_ids).toHaveLength(100);
    expect(args.p_ids[0]).toBe(ANA);
    expect(args.p_ids).not.toContain("drop me");
  });

  it("returns an empty map without calling the database when there is nothing to look up", async () => {
    await expect(q.getPublicProfiles(["x", ""])).resolves.toEqual(new Map());
    expect(fake.rpcCalls).toHaveLength(0);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("returns null on error and redirects a banned account", async () => {
    fake.onRpc(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(q.getPublicProfiles([ANA])).resolves.toBeNull();
    fake.onRpc(() => {
      throw new Error("offline");
    });
    await expect(q.getPublicProfiles([ANA])).resolves.toBeNull();
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(q.getPublicProfiles([ANA])).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("getChatModeration (CHAT_SUSPENDED, D-A5)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-01T15:00:00Z"));
    return () => vi.useRealTimers();
  });

  it("returns the active suspension with the reason of the latest non-revoked suspension", async () => {
    route({
      profiles: () => ({ data: { suspended_until: "2026-11-03T15:00:00Z" } }),
      bans: () => ({ data: { reason: "Ofensas no chat" } }),
    });
    await expect(q.getChatModeration()).resolves.toEqual({
      suspendedUntil: "2026-11-03T15:00:00Z",
      reason: "Ofensas no chat",
    });
    const [profile] = findQueries(fake, "profiles");
    expect(profile && hasOp(profile, "eq", "id", ME)).toBe(true);
    const [bans] = findQueries(fake, "bans");
    expect(opsOf(bans)).toEqual([
      "select(reason)",
      `eq(user_id,${ME})`,
      "eq(kind,suspension)",
      "is(revoked_at,null)",
      'order(created_at,{"ascending":false})',
      "limit(1)",
      "maybeSingle()",
    ]);
  });

  it("treats an expired suspension (until <= now) as no suspension and skips the bans read", async () => {
    route({ profiles: () => ({ data: { suspended_until: "2026-11-01T15:00:00Z" } }) });
    await expect(q.getChatModeration()).resolves.toEqual({ suspendedUntil: null, reason: null });
    expect(findQueries(fake, "bans")).toHaveLength(0);
  });

  it("returns no suspension without a profile row, with a null reason, or on failure", async () => {
    route({ profiles: () => ({ data: null }) });
    await expect(q.getChatModeration()).resolves.toEqual({ suspendedUntil: null, reason: null });
    route({
      profiles: () => ({ data: { suspended_until: "2026-12-01T00:00:00Z" } }),
      bans: () => ({ data: null }),
    });
    await expect(q.getChatModeration()).resolves.toEqual({
      suspendedUntil: "2026-12-01T00:00:00Z",
      reason: null,
    });
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getChatModeration()).resolves.toEqual({ suspendedUntil: null, reason: null });
  });
});

describe("getMyClass", () => {
  it("joins my membership, the class, its room and the member count", async () => {
    route({
      class_members: (query) =>
        hasOp(query, "select", "class_id") ? { data: { class_id: CLASS_ID } } : { count: 18 },
      classes: () => ({
        data: {
          id: CLASS_ID,
          name: "Turma Raio",
          emblem_symbol: "lightning",
          emblem_color: "blue",
        },
      }),
      chat_rooms: () => ({ data: { id: CLASS_ROOM } }),
    });
    await expect(q.getMyClass()).resolves.toEqual({
      id: CLASS_ID,
      name: "Turma Raio",
      emblemSymbol: "lightning",
      emblemColor: "blue",
      roomId: CLASS_ROOM,
      members: 18,
    });
    const [membership, count] = findQueries(fake, "class_members");
    expect(membership && hasOp(membership, "eq", "user_id", ME)).toBe(true);
    expect(count && hasOp(count, "eq", "class_id", CLASS_ID)).toBe(true);
    expect(opsOf(findQueries(fake, "classes")[0])[0]).toBe(
      "select(id, name, emblem_symbol, emblem_color)",
    );
  });

  it("returns null without a class, when the class is not readable, or on failure", async () => {
    route({ class_members: () => ({ data: null }) });
    await expect(q.getMyClass()).resolves.toBeNull();
    expect(findQueries(fake, "classes")).toHaveLength(0);

    route({
      class_members: (query) =>
        hasOp(query, "select", "class_id") ? { data: { class_id: CLASS_ID } } : { count: null },
      classes: () => ({ data: null }),
    });
    await expect(q.getMyClass()).resolves.toBeNull();

    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getMyClass()).resolves.toBeNull();
  });

  it("keeps the class when the room or the count are missing", async () => {
    route({
      class_members: (query) =>
        hasOp(query, "select", "class_id") ? { data: { class_id: CLASS_ID } } : {},
      classes: () => ({
        data: { id: CLASS_ID, name: "Turma Raio", emblem_symbol: "star", emblem_color: "red" },
      }),
      chat_rooms: () => ({ data: null }),
    });
    await expect(q.getMyClass()).resolves.toMatchObject({ roomId: null, members: null });
  });
});

describe("getGeneralRoomId", () => {
  it("reads the single general room", async () => {
    route({ chat_rooms: () => ({ data: { id: GENERAL } }) });
    await expect(q.getGeneralRoomId()).resolves.toBe(GENERAL);
    expect(opsOf(findQueries(fake, "chat_rooms")[0])).toEqual([
      "select(id)",
      "eq(kind,general)",
      "limit(1)",
      "maybeSingle()",
    ]);
  });

  it("returns null when missing or on failure", async () => {
    route({ chat_rooms: () => ({ data: null }) });
    await expect(q.getGeneralRoomId()).resolves.toBeNull();
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getGeneralRoomId()).resolves.toBeNull();
  });
});

describe("getDirectRoom (participation check — IDOR)", () => {
  function dm(kind: string, members: string[]): void {
    route({
      chat_rooms: () => ({ data: { id: DM, kind } }),
      chat_members: () => ({ data: members.map((user_id) => ({ user_id })) }),
    });
  }

  it("rejects a malformed id without reading", async () => {
    await expect(q.getDirectRoom("../geral")).resolves.toEqual({ status: "forbidden" });
    expect(fake.queries).toHaveLength(0);
  });

  it("returns the other participant of my DM", async () => {
    dm("direct", [ME, ANA]);
    await expect(q.getDirectRoom(DM)).resolves.toEqual({ status: "ok", otherUserId: ANA });
    const [members] = findQueries(fake, "chat_members");
    expect(opsOf(members)).toEqual(["select(user_id)", `eq(room_id,${DM})`, "limit(2)"]);
  });

  it("returns otherUserId null when the other person deleted the account", async () => {
    dm("direct", [ME]);
    await expect(q.getDirectRoom(DM)).resolves.toEqual({ status: "ok", otherUserId: null });
  });

  it("forbids a DM I am not part of (admin reading through RLS) and a non-direct room", async () => {
    dm("direct", [ANA, BLOCKED]);
    await expect(q.getDirectRoom(DM)).resolves.toEqual({ status: "forbidden" });
    dm("class", [ME, ANA]);
    await expect(q.getDirectRoom(DM)).resolves.toEqual({ status: "forbidden" });
    route({ chat_rooms: () => ({ data: null }), chat_members: () => ({ data: null }) });
    await expect(q.getDirectRoom(DM)).resolves.toEqual({ status: "forbidden" });
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getDirectRoom(DM)).resolves.toEqual({ status: "forbidden" });
  });
});

describe("getRecentMessages", () => {
  function rows(count: number) {
    return Array.from({ length: count }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(count - i).padStart(12, "0")}`,
      room_id: GENERAL,
      sender_id: i % 2 ? ANA : null,
      body: `msg ${count - i}`,
      created_at: `2026-11-01T12:${String(59 - i).padStart(2, "0")}:00Z`,
      deleted_at: null,
    }));
  }

  it("reads the last page of the room (desc by created_at, id), returned in chronological order", async () => {
    route({ messages: () => ({ data: rows(3) }) });
    const result = await q.getRecentMessages(GENERAL);
    expect(result?.messages.map((m) => m.body)).toEqual(["msg 1", "msg 2", "msg 3"]);
    expect(result?.hasMore).toBe(false);
    expect(result?.messages[0]).toEqual({
      id: "00000000-0000-4000-8000-000000000001",
      roomId: GENERAL,
      senderId: null,
      body: "msg 1",
      createdAt: "2026-11-01T12:57:00Z",
      deletedAt: null,
    });
    expect(opsOf(findQueries(fake, "messages")[0])).toEqual([
      "select(id, room_id, sender_id, body, created_at, deleted_at)",
      `eq(room_id,${GENERAL})`,
      'order(created_at,{"ascending":false})',
      'order(id,{"ascending":false})',
      "limit(50)",
    ]);
  });

  it("flags hasMore when a full page (50) comes back", async () => {
    route({ messages: () => ({ data: rows(50) }) });
    await expect(q.getRecentMessages(GENERAL)).resolves.toMatchObject({ hasMore: true });
  });

  it("returns null on error", async () => {
    route({ messages: () => ({ error: { code: "42501", message: "rls" } }) });
    await expect(q.getRecentMessages(GENERAL)).resolves.toBeNull();
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getRecentMessages(GENERAL)).resolves.toBeNull();
  });
});

describe("getFastTalkerState", () => {
  it("reads my message counter and whether fast-talker is already unlocked", async () => {
    route({
      user_stats: () => ({ data: { messages_sent: 49 } }),
      user_achievements: () => ({ data: null }),
    });
    await expect(q.getFastTalkerState()).resolves.toEqual({ messagesSent: 49, unlocked: false });
    expect(opsOf(findQueries(fake, "user_achievements")[0])).toEqual([
      "select(achievement_code)",
      `eq(user_id,${ME})`,
      "eq(achievement_code,fast-talker)",
      "maybeSingle()",
    ]);
    expect(hasOp(findQueries(fake, "user_stats")[0]!, "eq", "user_id", ME)).toBe(true);
  });

  it("defaults to 0 messages and, on failure, to unlocked (no celebration by mistake)", async () => {
    route({
      user_stats: () => ({ data: null }),
      user_achievements: () => ({ data: { achievement_code: "fast-talker" } }),
    });
    await expect(q.getFastTalkerState()).resolves.toEqual({ messagesSent: 0, unlocked: true });
    mocks.createClient.mockRejectedValue(new Error("boom"));
    await expect(q.getFastTalkerState()).resolves.toEqual({ messagesSent: 0, unlocked: true });
  });
});

describe("getChatListData (preview, author and unread from get_my_chat_rooms)", () => {
  function setup(generalPreview: string) {
    fake.onRpc((name) =>
      name === "get_my_chat_rooms"
        ? {
            data: [
              room({
                last_message_preview: generalPreview,
                last_message_sender_id: PEDRO,
                unread_count: 3,
              }),
              room({
                room_id: CLASS_ROOM,
                kind: "class",
                title: "Turma Raio",
                class_id: CLASS_ID,
                last_message_at: "2026-11-01T11:00:00Z",
                last_message_preview: "Thanks!",
                last_message_sender_id: ME,
              }),
              room({
                room_id: DM,
                kind: "direct",
                title: "",
                other_user_id: ANA,
                other_display_name: "Ana",
                other_avatar_key: "avatar-02",
                last_message_at: "2026-11-01T10:30:00Z",
                last_message_preview: "See you",
                last_message_sender_id: ANA,
                unread_count: 150,
              }),
              room({
                room_id: DM_REMOVED,
                kind: "direct",
                title: "",
                last_message_at: "2026-11-01T10:00:00Z",
                last_message_preview: null,
                last_message_sender_id: null,
              }),
              room({
                room_id: DM_EMPTY,
                kind: "direct",
                title: "",
                other_user_id: BLOCKED,
                other_display_name: "Caio",
                last_message_at: null,
                last_message_preview: null,
                last_message_sender_id: null,
              }),
            ],
          }
        : { data: [{ id: PEDRO, display_name: "Pedro", avatar_key: "avatar-05" }] },
    );
    route({
      class_members: (query) =>
        hasOp(query, "select", "class_id") ? { data: { class_id: CLASS_ID } } : { count: 3 },
      classes: () => ({
        data: { id: CLASS_ID, name: "Turma Raio", emblem_symbol: "star", emblem_color: "red" },
      }),
      chat_rooms: () => ({ data: { id: CLASS_ROOM } }),
    });
  }

  it("builds the list: titles, links, author prefix, removed messages, emblem and unread", async () => {
    setup("Hi\n\n everyone!");
    const data = await q.getChatListData();
    expect(data?.rooms).toEqual([
      {
        id: GENERAL,
        kind: "general",
        href: "/chat/geral",
        title: "Geral",
        avatarKey: null,
        removed: false,
        emblem: null,
        preview: "Pedro: Hi everyone!",
        previewAt: "2026-11-01T12:00:00Z",
        unreadCount: 3,
      },
      {
        id: CLASS_ROOM,
        kind: "class",
        href: "/chat/turma",
        title: "Turma Raio",
        avatarKey: null,
        removed: false,
        emblem: { symbol: "star", color: "red" },
        preview: "Você: Thanks!",
        previewAt: "2026-11-01T11:00:00Z",
        unreadCount: 0,
      },
      {
        id: DM,
        kind: "direct",
        href: `/chat/dm/${DM}`,
        title: "Ana",
        avatarKey: "avatar-02",
        removed: false,
        emblem: null,
        preview: "Ana: See you",
        previewAt: "2026-11-01T10:30:00Z",
        unreadCount: 100,
      },
      {
        id: DM_REMOVED,
        kind: "direct",
        href: `/chat/dm/${DM_REMOVED}`,
        title: "usuário removido",
        avatarKey: null,
        removed: true,
        emblem: null,
        preview: "Mensagem removida",
        previewAt: "2026-11-01T10:00:00Z",
        unreadCount: 0,
      },
      {
        id: DM_EMPTY,
        kind: "direct",
        href: `/chat/dm/${DM_EMPTY}`,
        title: "Caio",
        avatarKey: null,
        removed: false,
        emblem: null,
        preview: null,
        previewAt: null,
        unreadCount: 0,
      },
    ]);
    // Nomes: uma chamada, só para autores das salas coletivas que não sou eu (na DM o nome já vem na linha).
    const profileCalls = fake.rpcCalls.filter((call) => call.name === "get_public_profiles");
    expect(profileCalls).toEqual([{ name: "get_public_profiles", args: { p_ids: [PEDRO] } }]);
    // Nenhuma varredura de mensagens por sala nem leitura de bloqueios: tudo vem da RPC (SR-FE-32 no banco).
    expect(findQueries(fake, "messages")).toHaveLength(0);
    expect(findQueries(fake, "blocks")).toHaveLength(0);
  });

  it("truncates long previews to 80 characters with an ellipsis", async () => {
    setup("a".repeat(120));
    const data = await q.getChatListData();
    expect(data?.rooms[0]?.preview).toBe(`Pedro: ${"a".repeat(79)}…`);
  });

  it("shows 'Usuário removido' for an author without a public profile or with a deleted account", async () => {
    setup("Hello");
    fake.onRpc((name) =>
      name === "get_my_chat_rooms"
        ? {
            data: [
              room({ last_message_preview: "Hello", last_message_sender_id: PEDRO }),
              room({
                room_id: CLASS_ROOM,
                kind: "class",
                last_message_preview: "Bye",
                last_message_sender_id: null,
              }),
            ],
          }
        : { data: [] },
    );
    const data = await q.getChatListData();
    expect(data?.rooms.map((r) => r.preview)).toEqual([
      "Usuário removido: Hello",
      "Usuário removido: Bye",
    ]);
  });

  it("keeps the list when the author names cannot be read (falls back to 'Usuário removido')", async () => {
    setup("Hello");
    fake.onRpc((name) =>
      name === "get_my_chat_rooms"
        ? { data: [room({ last_message_preview: "Hello", last_message_sender_id: PEDRO })] }
        : { error: { code: "XX000", message: "x" } },
    );
    const data = await q.getChatListData();
    expect(data?.rooms[0]?.preview).toBe("Usuário removido: Hello");
  });

  it("returns null when the rooms cannot be read", async () => {
    fake.onRpc(() => ({ error: { code: "XX000", message: "x" } }));
    route({ class_members: () => ({ data: null }) });
    await expect(q.getChatListData()).resolves.toBeNull();
  });
});

describe("getRoomUnreadCount", () => {
  it("returns the server unread count of that room, 0 for an unknown room or a read error", async () => {
    fake.onRpc(() => ({
      data: [room({ unread_count: 2 }), room({ room_id: DM, kind: "direct", unread_count: 9 })],
    }));
    await expect(q.getRoomUnreadCount(DM)).resolves.toBe(9);
    await expect(q.getRoomUnreadCount(CLASS_ROOM)).resolves.toBe(0);
    fake.onRpc(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(q.getRoomUnreadCount(DM)).resolves.toBe(0);
  });
});

describe("getPublicProfilePage (/u/[id], get_public_profile)", () => {
  function profile(overrides: Record<string, unknown> = {}) {
    return {
      id: ANA,
      display_name: "Ana",
      avatar_key: "avatar-02",
      level: 3,
      class_id: CLASS_ID,
      class_name: "Turma Raio",
      class_emblem_symbol: "crown",
      class_emblem_color: "navy",
      achievements: ["first-lesson", 7, "streak-7-days"],
      blocked_by_me: false,
      ...overrides,
    };
  }

  it("maps level, class, unlocked achievements and blocked_by_me", async () => {
    fake.onRpc(() => ({ data: profile({ blocked_by_me: true }) }));
    await expect(q.getPublicProfilePage(ANA)).resolves.toEqual({
      id: ANA,
      displayName: "Ana",
      avatarKey: "avatar-02",
      level: 3,
      group: { id: CLASS_ID, name: "Turma Raio", emblemSymbol: "crown", emblemColor: "navy" },
      achievements: ["first-lesson", "streak-7-days"],
      blockedByMe: true,
    });
    expect(fake.rpcCalls).toEqual([{ name: "get_public_profile", args: { p_profile_id: ANA } }]);
  });

  it("has no class without class id or name, and level 1 for a missing or invalid level", async () => {
    fake.onRpc(() => ({
      data: profile({ class_id: null, level: 0, achievements: null, avatar_key: null }),
    }));
    await expect(q.getPublicProfilePage(ANA)).resolves.toMatchObject({
      group: null,
      level: 1,
      achievements: [],
      avatarKey: "",
      blockedByMe: false,
    });
    fake.onRpc(() => ({ data: profile({ class_name: null, level: 4.7 }) }));
    await expect(q.getPublicProfilePage(ANA)).resolves.toMatchObject({ group: null, level: 4 });
  });

  it("returns null (404) for a malformed id without reading, and for 0 rows (unknown or banned)", async () => {
    await expect(q.getPublicProfilePage("not-a-uuid")).resolves.toBeNull();
    expect(fake.rpcCalls).toHaveLength(0);
    fake.onRpc(() => ({ data: null }));
    await expect(q.getPublicProfilePage(ANA)).resolves.toBeNull();
    fake.onRpc(() => ({ data: profile({ display_name: null }) }));
    await expect(q.getPublicProfilePage(ANA)).resolves.toBeNull();
  });

  it("returns 'error' on a read or network failure and redirects a banned viewer", async () => {
    fake.onRpc(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(q.getPublicProfilePage(ANA)).resolves.toBe("error");
    fake.onRpc(() => {
      throw new Error("fetch failed");
    });
    await expect(q.getPublicProfilePage(ANA)).resolves.toBe("error");
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(q.getPublicProfilePage(ANA)).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });

  it("checks the session before reading", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(q.getPublicProfilePage(ANA)).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(fake.rpcCalls).toHaveLength(0);
  });
});
