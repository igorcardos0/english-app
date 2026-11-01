import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BASELINE_STORAGE_KEY,
  LAST_SEEN_STORAGE_KEY,
  UNREAD_CACHE_KEY,
  UNREAD_CACHE_TTL_MS,
  UNREAD_CHANGED_EVENT,
  badgeText,
  chatButtonLabel,
  markRoomSeen,
  othersFilter,
  readBaseline,
  readSeenMap,
  readUnreadCache,
  roomsWithPossibleUnread,
  unreadPhrase,
  writeUnreadCache,
} from "./unread";

beforeEach(() => window.localStorage.clear());
afterEach(() => window.localStorage.clear());

const ME = "22222222-2222-4222-8222-222222222222";
const ANA = "33333333-3333-4333-8333-333333333333";

describe("rótulos", () => {
  it("badge 1–9 e 9+, rótulo do IconButton com o contador", () => {
    expect(badgeText(3)).toBe("3");
    expect(badgeText(12)).toBe("9+");
    expect(unreadPhrase(1)).toBe("1 mensagem não lida");
    expect(chatButtonLabel(0)).toBe("Chat");
    expect(chatButtonLabel(3)).toBe("Chat, 3 mensagens não lidas");
    expect(chatButtonLabel(10)).toBe("Chat, 9+ mensagens não lidas");
  });
});

describe("leitura por aparelho", () => {
  it("markRoomSeen só avança, tira a sala do cache e avisa o badge", () => {
    writeUnreadCache({ at: Date.now(), total: 5, perRoom: { r1: 3, r2: 2 } });
    const listener = vi.fn();
    window.addEventListener(UNREAD_CHANGED_EVENT, listener);
    markRoomSeen("r1", "2026-11-01T10:00:00Z");
    markRoomSeen("r1", "2026-11-01T09:00:00Z");
    window.removeEventListener(UNREAD_CHANGED_EVENT, listener);
    expect(readSeenMap()).toEqual({ r1: "2026-11-01T10:00:00Z" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ roomId: "r1" });
    expect(readUnreadCache(Date.now())).toMatchObject({ total: 2, perRoom: { r2: 2 } });
  });

  it("dados corrompidos no armazenamento não quebram", () => {
    window.localStorage.setItem(LAST_SEEN_STORAGE_KEY, "{oops");
    expect(readSeenMap()).toEqual({});
    window.localStorage.setItem(
      LAST_SEEN_STORAGE_KEY,
      JSON.stringify({ a: "nope", b: "2026-11-01T00:00:00Z" }),
    );
    expect(readSeenMap()).toEqual({ b: "2026-11-01T00:00:00Z" });
  });

  it("baseline é gravada no 1º uso e reaproveitada", () => {
    const first = readBaseline(Date.parse("2026-11-01T10:00:00Z"));
    expect(window.localStorage.getItem(BASELINE_STORAGE_KEY)).toBe(first);
    expect(readBaseline(Date.parse("2026-12-01T10:00:00Z"))).toBe(first);
  });

  it("cache vale 60 s", () => {
    writeUnreadCache({ at: 1000, total: 1, perRoom: { r: 1 } });
    expect(readUnreadCache(1000 + UNREAD_CACHE_TTL_MS)).not.toBeNull();
    expect(readUnreadCache(1001 + UNREAD_CACHE_TTL_MS)).toBeNull();
    window.localStorage.setItem(UNREAD_CACHE_KEY, "[]");
    expect(readUnreadCache(1000)).toBeNull();
  });
});

describe("roomsWithPossibleUnread", () => {
  const baseline = "2026-11-01T10:00:00Z";
  const rooms = [
    { id: "g", kind: "general" as const, lastMessageAt: "2026-11-01T09:00:00Z" },
    { id: "t", kind: "class" as const, lastMessageAt: "2026-11-01T11:00:00Z" },
    { id: "d", kind: "direct" as const, lastMessageAt: "2026-10-01T11:00:00Z" },
    { id: "e", kind: "direct" as const, lastMessageAt: null },
    { id: "s", kind: "direct" as const, lastMessageAt: "2026-11-01T11:00:00Z" },
  ];

  it("coletivas nunca abertas contam da baseline; DMs nunca abertas, desde o começo", () => {
    const result = roomsWithPossibleUnread(rooms, { s: "2026-11-01T11:00:00Z" }, baseline);
    expect(result.map((r) => [r.room.id, r.since])).toEqual([
      ["t", baseline],
      ["d", null],
    ]);
  });
});

describe("othersFilter", () => {
  it("exclui o próprio aluno e os bloqueados, mantém 'usuário removido'", () => {
    expect(othersFilter(ME, [])).toBe(`sender_id.is.null,and(sender_id.neq.${ME})`);
    expect(othersFilter(ME, [ANA, "x),or(1=1"])).toBe(
      `sender_id.is.null,and(sender_id.neq.${ME},sender_id.not.in.(${ANA}))`,
    );
  });
});
