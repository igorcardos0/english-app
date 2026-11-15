import { beforeEach, describe, expect, it } from "vitest";

import { classifySendError } from "./send-errors";
import { deliverMessage, isDuplicateClientId } from "./send";

const ME = "11111111-1111-4111-8111-111111111111";
const ROOM = "22222222-2222-4222-8222-222222222222";
const CLIENT = "33333333-3333-4333-8333-333333333333";
const SAVED_ID = "44444444-4444-4444-8444-444444444444";

const ROW = {
  id: SAVED_ID,
  room_id: ROOM,
  sender_id: ME,
  body: "Hi!",
  created_at: "2026-11-01T12:00:00Z",
  deleted_at: null,
};

type Result = { data: unknown; error: { code?: string; message?: string } | null };

/**
 * Banco fake com a regra do trigger (O3-DA-03 §E): o 2º INSERT do mesmo remetente com o mesmo `client_id` é no-op
 * (0 linhas, sem erro). `insertPlan` permite simular a resposta perdida (rede) depois de gravar.
 */
function fakeDb() {
  const stored = new Map<string, typeof ROW>();
  const calls = { inserts: [] as Record<string, unknown>[], finds: [] as [string, string][] };
  let insertPlan: ((values: Record<string, unknown>) => Result | "throw-after-save") | null = null;

  const client = {
    from(table: string) {
      expect(table).toBe("messages");
      return {
        insert(values: Record<string, unknown>) {
          calls.inserts.push(values);
          return {
            select: () => ({
              maybeSingle: async (): Promise<Result> => {
                const planned = insertPlan?.(values);
                const key = String(values.client_id);
                if (planned && planned !== "throw-after-save") return planned;
                if (stored.has(key)) return { data: null, error: null }; // no-op do trigger
                stored.set(key, ROW);
                if (planned === "throw-after-save") throw new TypeError("Failed to fetch");
                return { data: ROW, error: null };
              },
            }),
          };
        },
        select: () => ({
          eq: (col1: string, v1: string) => ({
            eq: (col2: string, v2: string) => ({
              maybeSingle: async (): Promise<Result> => {
                expect([col1, col2]).toEqual(["client_id", "sender_id"]);
                calls.finds.push([v1, v2]);
                return { data: v2 === ME ? (stored.get(v1) ?? null) : null, error: null };
              },
            }),
          }),
        }),
      };
    },
  };
  return {
    client: client as never,
    calls,
    stored,
    plan(fn: typeof insertPlan) {
      insertPlan = fn;
    },
  };
}

const input = { roomId: ROOM, body: "Hi!", clientId: CLIENT, senderId: ME };

let db: ReturnType<typeof fakeDb>;
beforeEach(() => {
  db = fakeDb();
});

describe("deliverMessage — envio com client_id", () => {
  it("1º envio: INSERT com room_id, body e client_id; devolve a linha", async () => {
    const result = await deliverMessage(db.client, input);
    expect(result).toEqual({
      ok: true,
      resent: false,
      message: expect.objectContaining({ id: SAVED_ID, body: "Hi!" }),
    });
    expect(db.calls.inserts).toEqual([{ room_id: ROOM, body: "Hi!", client_id: CLIENT }]);
    expect(db.calls.finds).toEqual([]);
  });

  it("reenvio idempotente: a 1ª tentativa gravou mas a resposta se perdeu; a 2ª (mesmo client_id) confirma a mesma linha", async () => {
    db.plan(() => "throw-after-save");
    const first = await deliverMessage(db.client, input);
    expect(first.ok).toBe(false);
    if (!first.ok) expect(classifySendError(first.error, Date.now()).kind).toBe("network");

    db.plan(null);
    const second = await deliverMessage(db.client, input);
    expect(second).toEqual({
      ok: true,
      resent: true,
      message: expect.objectContaining({ id: SAVED_ID }),
    });
    // os dois INSERTs com o mesmo client_id; o banco guardou uma linha só
    expect(db.calls.inserts.map((v) => v.client_id)).toEqual([CLIENT, CLIENT]);
    expect(db.stored.size).toBe(1);
    expect(db.calls.finds).toEqual([[CLIENT, ME]]);
  });

  it("corrida de 2 reenvios: 23505 em messages_sender_client_id_key também busca a linha gravada", async () => {
    db.stored.set(CLIENT, ROW);
    db.plan(() => ({
      data: null,
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "messages_sender_client_id_key"',
      },
    }));
    const result = await deliverMessage(db.client, input);
    expect(result).toMatchObject({ ok: true, resent: true, message: { id: SAVED_ID } });
  });

  it("recusa do trigger (ex.: palavrão) não busca nada e volta o erro", async () => {
    db.plan(() => ({ data: null, error: { code: "P0001", message: "CHAT_PROFANITY" } }));
    const result = await deliverMessage(db.client, input);
    expect(result).toEqual({ ok: false, error: { code: "P0001", message: "CHAT_PROFANITY" } });
    expect(db.calls.finds).toEqual([]);
  });

  it("no-op sem linha encontrada vira falha de rede (bolha 'Não enviada', reenvio seguro)", async () => {
    db.plan(() => ({ data: null, error: null }));
    const result = await deliverMessage(db.client, input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(classifySendError(result.error, Date.now()).kind).toBe("network");
  });
});

describe("isDuplicateClientId", () => {
  it("só 23505 que não seja da PK", () => {
    expect(isDuplicateClientId({ code: "23505", message: "messages_sender_client_id_key" })).toBe(
      true,
    );
    expect(isDuplicateClientId({ code: "23505" })).toBe(true);
    expect(isDuplicateClientId({ code: "23505", message: 'constraint "messages_pkey"' })).toBe(
      false,
    );
    expect(isDuplicateClientId({ code: "P0001", message: "CHAT_RATE_MINUTE" })).toBe(false);
    expect(isDuplicateClientId(null)).toBe(false);
  });
});
