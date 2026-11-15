import { afterEach, describe, expect, it } from "vitest";

import type { ChatMessage } from "./types";
import {
  LEGACY_UNREAD_STORAGE_KEYS,
  UNREAD_CAP,
  badgeText,
  chatButtonLabel,
  clearLegacyUnreadStorage,
  initialUnreadMarker,
  normalizeUnread,
  roomPhrase,
  totalUnread,
  unreadPhrase,
  withoutRoom,
} from "./unread";

const ME = "22222222-2222-4222-8222-222222222222";
const ANA = "33333333-3333-4333-8333-333333333333";
const BLOCKED = "44444444-4444-4444-8444-444444444444";

function msg(n: number, senderId: string | null, extra: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    roomId: "r",
    senderId,
    body: `m${n}`,
    createdAt: new Date(Date.UTC(2026, 10, 1, 12, n)).toISOString(),
    deletedAt: null,
    ...extra,
  };
}

afterEach(() => window.localStorage.clear());

describe("rótulos (teto 100 do banco = 99+)", () => {
  it("badge com o número até 99 e 99+ a partir de 100; rótulo do IconButton igual ao badge", () => {
    expect(badgeText(3)).toBe("3");
    expect(badgeText(12)).toBe("12");
    expect(badgeText(99)).toBe("99");
    expect(badgeText(UNREAD_CAP)).toBe("99+");
    expect(badgeText(140)).toBe("99+");
    expect(unreadPhrase(1)).toBe("1 mensagem não lida");
    expect(unreadPhrase(12)).toBe("12 mensagens não lidas");
    expect(unreadPhrase(100)).toBe("99+ mensagens não lidas");
    expect(chatButtonLabel(0)).toBe("Chat");
    expect(chatButtonLabel(3)).toBe("Chat, 3 mensagens não lidas");
    expect(chatButtonLabel(104)).toBe("Chat, 99+ mensagens não lidas");
  });

  it("normalizeUnread aceita só números positivos e limita a 100", () => {
    expect(normalizeUnread(7)).toBe(7);
    expect(normalizeUnread(100)).toBe(100);
    expect(normalizeUnread(250)).toBe(100);
    expect(normalizeUnread(2.7)).toBe(2);
    for (const bad of [0, -1, Number.NaN, "3", null, undefined]) {
      expect(normalizeUnread(bad)).toBe(0);
    }
  });
});

describe("mapa por sala", () => {
  it("totalUnread soma e withoutRoom tira a sala (mesmo objeto quando ela não está)", () => {
    const map = { a: 2, b: 100 };
    expect(totalUnread(map)).toBe(102);
    expect(withoutRoom(map, "a")).toEqual({ b: 100 });
    expect(map).toEqual({ a: 2, b: 100 });
    expect(withoutRoom(map, "z")).toBe(map);
    expect(withoutRoom(map, null)).toBe(map);
  });
});

describe("initialUnreadMarker (separador 'Novas mensagens' com a contagem do servidor)", () => {
  const list = [
    msg(1, ANA),
    msg(2, ME),
    msg(3, ANA),
    msg(4, BLOCKED),
    msg(5, ANA, { deletedAt: "2026-11-01T13:00:00Z" }),
    msg(6, null),
    msg(7, ME),
  ];

  it("marca a mais antiga das N não lidas, com o mesmo critério da RPC (sem minhas, apagadas e bloqueados)", () => {
    const marker = initialUnreadMarker(list, {
      unreadCount: 2,
      myId: ME,
      blockedIds: [BLOCKED],
    });
    expect(marker).toEqual({ firstId: list[2]!.id, count: 2 });
  });

  it("contagem maior que o carregado (ex.: 100 = 99+) marca a 1ª que conta e mantém a contagem", () => {
    expect(initialUnreadMarker(list, { unreadCount: 100, myId: ME, blockedIds: [] })).toEqual({
      firstId: list[0]!.id,
      count: 100,
    });
  });

  it("sem não lidas, ou só mensagens minhas, não há separador", () => {
    expect(initialUnreadMarker(list, { unreadCount: 0, myId: ME, blockedIds: [] })).toBeNull();
    expect(
      initialUnreadMarker([msg(1, ME), msg(2, ME)], { unreadCount: 3, myId: ME, blockedIds: [] }),
    ).toBeNull();
  });

  it("ignora bolhas locais (ainda sem linha no banco)", () => {
    const local = { ...msg(8, ANA), clientId: "c1", status: "sending" as const };
    expect(
      initialUnreadMarker([msg(1, ANA), local], { unreadCount: 1, myId: ME, blockedIds: [] }),
    ).toEqual({ firstId: msg(1, ANA).id, count: 1 });
  });
});

describe("limpeza do modelo antigo (não lidas por aparelho)", () => {
  it("apaga as 3 chaves antigas e não mexe nas outras", () => {
    for (const key of LEGACY_UNREAD_STORAGE_KEYS) window.localStorage.setItem(key, "{}");
    window.localStorage.setItem("bt-theme", "dark");
    clearLegacyUnreadStorage();
    for (const key of LEGACY_UNREAD_STORAGE_KEYS) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
    expect(window.localStorage.getItem("bt-theme")).toBe("dark");
  });
});

describe("roomPhrase", () => {
  it("nomeia a sala do card do Início", () => {
    expect(roomPhrase({ kind: "general", title: "Geral" })).toBe("sala geral");
    expect(roomPhrase({ kind: "class", title: "Relâmpago" })).toBe("sala da turma");
    expect(roomPhrase({ kind: "direct", title: "Ana" })).toBe("conversa com Ana");
  });
});
