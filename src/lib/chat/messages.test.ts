import { describe, expect, it } from "vitest";

import {
  addOptimistic,
  applyUpdate,
  catchUpSince,
  confirmOptimistic,
  mergeMessages,
  newClientId,
  oldestPersisted,
  olderPageResult,
  removeLocal,
  setLocalStatus,
  visibleMessages,
} from "./messages";
import { isUuid, type ChatMessage } from "./types";

const ROOM = "11111111-1111-4111-8111-111111111111";
const ME = "22222222-2222-4222-8222-222222222222";
const ANA = "33333333-3333-4333-8333-333333333333";

function msg(id: string, at: string, senderId: string | null = ANA, body = `m ${id}`): ChatMessage {
  return { id, roomId: ROOM, senderId, body, createdAt: at, deletedAt: null };
}

function optimistic(body: string, now: number, current: ChatMessage[] = []) {
  return addOptimistic(current, { clientId: "c1", roomId: ROOM, senderId: ME, body, now });
}

describe("mergeMessages", () => {
  it("ordena por created_at (desempate por id) e não duplica pelo id", () => {
    const a = msg("a", "2026-11-01T10:00:00Z");
    const b = msg("b", "2026-11-01T10:01:00Z");
    const c = msg("c", "2026-11-01T10:01:00Z");
    expect(mergeMessages([b], [c, a, b], ME).map((m) => m.id)).toEqual(["a", "b", "c"]);
  });

  it("mesmo id substitui (UPDATE de deleted_at)", () => {
    const a = msg("a", "2026-11-01T10:00:00Z");
    const removed = { ...a, body: "", deletedAt: "2026-11-01T10:05:00Z" };
    expect(mergeMessages([a], [removed], ME)).toEqual([removed]);
  });

  it("eco da própria mensagem substitui a bolha otimista com o mesmo texto", () => {
    const list = optimistic("Hello!", Date.parse("2026-11-01T10:00:00Z"));
    const echo = msg("real", "2026-11-01T10:00:01Z", ME, "Hello!");
    const merged = mergeMessages(list, [echo], ME);
    expect(merged).toEqual([echo]);
    // A resposta do insert chega depois: nada duplica.
    expect(confirmOptimistic(merged, "c1", echo)).toEqual([echo]);
  });

  it("mensagem de outra pessoa com o mesmo texto não apaga a otimista", () => {
    const list = optimistic("Hi", Date.parse("2026-11-01T10:00:00Z"));
    const merged = mergeMessages(list, [msg("x", "2026-11-01T10:00:02Z", ANA, "Hi")], ME);
    expect(merged).toHaveLength(2);
  });
});

describe("bolha otimista", () => {
  it("nunca fica antes da última recebida e muda de estado pelo clientId", () => {
    const last = msg("a", "2026-11-01T10:00:00Z");
    const list = optimistic("Yo", Date.parse("2026-11-01T09:00:00Z"), [last]);
    expect(Date.parse(list[1]?.createdAt ?? "")).toBeGreaterThan(Date.parse(last.createdAt));
    expect(list[1]).toMatchObject({ status: "sending", clientId: "c1", id: "local:c1" });
    const failed = setLocalStatus(list, "c1", "failed");
    expect(failed[1]?.status).toBe("failed");
    expect(removeLocal(failed, "c1")).toEqual([last]);
  });

  it("confirmOptimistic troca a otimista pela linha real", () => {
    const saved = msg("real", "2026-11-01T10:00:00Z", ME, "Yo");
    expect(confirmOptimistic(optimistic("Yo", 0), "c1", saved)).toEqual([saved]);
  });
});

describe("applyUpdate", () => {
  it("só troca mensagens já carregadas", () => {
    const a = msg("a", "2026-11-01T10:00:00Z");
    const restored = { ...a, body: "back" };
    expect(applyUpdate([a], restored)).toEqual([restored]);
    expect(applyUpdate([a], msg("z", "2026-11-01T09:00:00Z"))).toEqual([a]);
  });
});

describe("paginação por cursor", () => {
  it("oldestPersisted ignora bolhas locais", () => {
    const local = optimistic("x", 0);
    const a = msg("a", "2026-11-01T10:00:00Z");
    expect(oldestPersisted([...local, a])).toBe(a);
    expect(oldestPersisted(local)).toBeNull();
  });

  it("página cheia com novidades = tem mais; repetidas não contam", () => {
    const first = msg("a", "2026-11-01T10:00:00Z");
    const older = msg("b", "2026-11-01T09:00:00Z");
    expect(olderPageResult([first], [first, older], 2)).toEqual({ hasMore: true, fresh: [older] });
    expect(olderPageResult([first], [first, older], 50).hasMore).toBe(false);
    expect(olderPageResult([first], [first, first], 2).hasMore).toBe(false);
  });

  it("catchUpSince volta 10 s antes da última recebida", () => {
    expect(catchUpSince([msg("a", "2026-11-01T10:00:00.000Z")])).toBe("2026-11-01T09:59:50.000Z");
    expect(catchUpSince([])).toBeNull();
  });
});

describe("visibleMessages (SR-FE-32)", () => {
  const blocked = new Set([ANA]);
  const list = [
    msg("a", "2026-11-01T10:00:00Z", ANA),
    msg("b", "2026-11-01T10:01:00Z", ME),
    msg("c", "2026-11-01T10:02:00Z", null),
  ];

  it("esconde quem o aluno bloqueou na geral e na turma", () => {
    expect(visibleMessages(list, "general", blocked).map((m) => m.id)).toEqual(["b", "c"]);
    expect(visibleMessages(list, "class", blocked).map((m) => m.id)).toEqual(["b", "c"]);
  });

  it("na DM a conversa continua visível", () => {
    expect(visibleMessages(list, "direct", blocked)).toHaveLength(3);
  });
});

describe("eco com client_id (reenvio idempotente)", () => {
  it("o eco do Realtime com echoOf substitui a bolha da mesma mensagem, inclusive 'Não enviada'", () => {
    const sending = optimistic("Hi!", Date.parse("2026-11-01T12:00:00Z"));
    const failed = setLocalStatus(sending, "c1", "failed");
    const echo = { ...msg("m1", "2026-11-01T12:00:01Z", ME, "Hi!"), echoOf: "c1" };
    const merged = mergeMessages(failed, [echo], ME);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.id).toBe("m1");
  });

  it("echoOf de outra bolha não apaga a errada; sem echoOf vale o texto (bolha 'Enviando…')", () => {
    const list = addOptimistic(optimistic("Hi!", 1_000), {
      clientId: "c2",
      roomId: ROOM,
      senderId: ME,
      body: "Bye!",
      now: 2_000,
    });
    const echo = { ...msg("m2", "2026-11-01T12:00:01Z", ME, "Bye!"), echoOf: "c2" };
    const merged = mergeMessages(list, [echo], ME);
    expect(merged.map((m) => m.clientId ?? m.id)).toEqual(["c1", "m2"]);
  });
});

describe("newClientId", () => {
  it("gera uuid v4 (aceito pela coluna uuid) e diferente a cada bolha", () => {
    const a = newClientId();
    const b = newClientId();
    expect(isUuid(a)).toBe(true);
    expect(a).not.toBe(b);
    expect(a[14]).toBe("4");
  });

  it("sem crypto.randomUUID (contexto não seguro) cai para getRandomValues, ainda uuid v4", () => {
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      const id = newClientId();
      expect(isUuid(id)).toBe(true);
      expect(id[14]).toBe("4");
      expect("89ab").toContain(id[19]);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
    }
  });
});
