// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const SECRET = "s".repeat(43);
const P256DH = `B${"a".repeat(86)}`;
const AUTH = "abcdefghijklmnopqrstuv";

const mocks = vi.hoisted(() => ({
  env: {} as Record<string, unknown>,
  sendNotification: vi.fn(),
  rpc: vi.fn(),
  deleted: [] as string[][],
  updates: [] as { values: Record<string, unknown>; ids: string[] }[],
  failureCounts: new Map<string, number>(),
  /** Simula o 42501 do Supabase local (service_role sem privilégio de tabela) nas escritas. */
  writeError: null as null | { code: string },
  timingSafeEqual: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ getServerEnv: () => mocks.env }));

vi.mock("node:crypto", async () => {
  const actual = await vi.importActual<typeof import("node:crypto")>("node:crypto");
  mocks.timingSafeEqual.mockImplementation(actual.timingSafeEqual);
  return { ...actual, timingSafeEqual: mocks.timingSafeEqual };
});

vi.mock("web-push", () => {
  class WebPushError extends Error {
    statusCode: number;
    constructor(statusCode: number) {
      super("push failed");
      this.statusCode = statusCode;
    }
  }
  const api = { sendNotification: mocks.sendNotification, WebPushError };
  return { default: api, ...api };
});

/** Cliente admin fake: só o que a rota usa (rpc + push_subscriptions delete/select/update). */
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: mocks.rpc,
    from: (table: string) => {
      expect(table).toBe("push_subscriptions");
      return {
        delete: () => ({
          in: async (_col: string, ids: string[]) => {
            mocks.deleted.push(ids);
            return { error: mocks.writeError };
          },
        }),
        select: () => ({
          in: async (_col: string, ids: string[]) => ({
            data: ids.map((id) => ({ id, failure_count: mocks.failureCounts.get(id) ?? 0 })),
            error: null,
          }),
        }),
        update: (values: Record<string, unknown>) => ({
          in: async (_col: string, ids: string[]) => {
            mocks.updates.push({ values, ids });
            return { error: mocks.writeError };
          },
          eq: async (_col: string, id: string) => {
            mocks.updates.push({ values, ids: [id] });
            return { error: mocks.writeError };
          },
        }),
      };
    },
  }),
}));

const { GET } = await import("./route");
const { REMINDER_PAYLOAD } = await import("@/lib/push/reminder");

function request(authorization?: string) {
  const headers = new Headers();
  if (authorization !== undefined) headers.set("authorization", authorization);
  return new Request("http://localhost:3100/api/cron/streak-reminder", { headers }) as never;
}

const target = (id: string, endpoint = `https://fcm.googleapis.com/fcm/send/${id}`) => ({
  user_id: `u-${id}`,
  subscription_id: id,
  endpoint,
  p256dh: P256DH,
  auth_key: AUTH,
  current_streak: 3,
});

beforeEach(() => {
  mocks.env = {
    CRON_SECRET: SECRET,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: "p".repeat(87),
    VAPID_PRIVATE_KEY: "k".repeat(43),
    VAPID_SUBJECT: "mailto:dev@bitenglish.test",
  };
  mocks.sendNotification.mockReset().mockResolvedValue({ statusCode: 201 });
  mocks.rpc.mockReset().mockResolvedValue({ data: [], error: null });
  mocks.deleted.length = 0;
  mocks.updates.length = 0;
  mocks.failureCounts.clear();
  mocks.writeError = null;
  mocks.timingSafeEqual.mockClear();
});

describe("GET /api/cron/streak-reminder — autorização (SR-FE-19)", () => {
  it("401 sem cabeçalho, com segredo errado, sem Bearer e com CRON_SECRET ausente/curto", async () => {
    for (const auth of [undefined, "Bearer errado", SECRET, `Basic ${SECRET}`, "Bearer "]) {
      const response = await GET(request(auth));
      expect(response.status, String(auth)).toBe(401);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    mocks.env.CRON_SECRET = undefined;
    expect((await GET(request(`Bearer ${SECRET}`))).status).toBe(401);
    mocks.env.CRON_SECRET = "curto-demais";
    expect((await GET(request("Bearer curto-demais"))).status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.sendNotification).not.toHaveBeenCalled();
  });

  it("compara em tempo constante (SHA-256 + timingSafeEqual, buffers de 32 bytes)", async () => {
    await GET(request("Bearer errado"));
    expect(mocks.timingSafeEqual).toHaveBeenCalledTimes(1);
    const [a, b] = mocks.timingSafeEqual.mock.calls[0] as [Buffer, Buffer];
    expect(a.length).toBe(32);
    expect(b.length).toBe(32);
  });

  it("503 sem VAPID configurada: nenhum alvo reivindicado, nenhum envio", async () => {
    mocks.env.VAPID_PRIVATE_KEY = undefined;
    const response = await GET(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ sent: 0, targets: 0 });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("GET /api/cron/streak-reminder — envio (SR-FE-20/21)", () => {
  it("200 com segredo: envia para a inscrição fake com payload genérico, TTL e timeout", async () => {
    mocks.rpc.mockResolvedValue({ data: [target("s1")], error: null });
    const response = await GET(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      targets: 1,
      sent: 1,
      removed: 0,
      failed: 0,
      skipped: 0,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("claim_streak_reminder_targets");
    const [subscription, payload, options] = mocks.sendNotification.mock.calls[0]!;
    expect(subscription).toEqual({
      endpoint: "https://fcm.googleapis.com/fcm/send/s1",
      keys: { p256dh: P256DH, auth: AUTH },
    });
    expect(JSON.parse(payload as string)).toEqual(REMINDER_PAYLOAD);
    expect(options).toMatchObject({ TTL: 43_200, timeout: 10_000 });
    // sucesso: last_success_at + failure_count = 0
    expect(mocks.updates).toEqual([
      { values: { last_success_at: expect.any(String), failure_count: 0 }, ids: ["s1"] },
    ]);
  });

  it("payload sem dado pessoal (nome, sequência, e-mail, id)", () => {
    const text = JSON.stringify(REMINDER_PAYLOAD);
    expect(text).not.toMatch(/\d+ dias|@|u-s1|\{n\}/);
    expect(REMINDER_PAYLOAD.url).toBe("/inicio");
  });

  it("410/404 apaga a inscrição; outra falha incrementa failure_count", async () => {
    const { default: webpush } = await import("web-push");
    const WebPushError = (webpush as unknown as { WebPushError: new (s: number) => Error })
      .WebPushError;
    mocks.rpc.mockResolvedValue({
      data: [target("gone410"), target("gone404"), target("boom"), target("ok")],
      error: null,
    });
    mocks.failureCounts.set("boom", 2);
    mocks.sendNotification.mockImplementation(async (sub: { endpoint: string }) => {
      if (sub.endpoint.endsWith("gone410")) throw new WebPushError(410);
      if (sub.endpoint.endsWith("gone404")) throw new WebPushError(404);
      if (sub.endpoint.endsWith("boom")) throw new WebPushError(500);
      return { statusCode: 201 };
    });
    const response = await GET(request(`Bearer ${SECRET}`));
    expect(await response.json()).toEqual({
      targets: 4,
      sent: 1,
      removed: 2,
      failed: 1,
      skipped: 0,
    });
    expect(mocks.deleted).toEqual([["gone410", "gone404"]]);
    expect(mocks.updates).toContainEqual({ values: { failure_count: 3 }, ids: ["boom"] });
  });

  it("revalida o endpoint antes do POST: fora da allow-list nunca é chamado", async () => {
    mocks.rpc.mockResolvedValue({
      data: [target("ssrf", "https://169.254.169.254/latest/meta-data")],
      error: null,
    });
    const body = await (await GET(request(`Bearer ${SECRET}`))).json();
    expect(body).toMatchObject({ targets: 1, sent: 0, skipped: 1 });
    expect(mocks.sendNotification).not.toHaveBeenCalled();
  });

  it("escrita de manutenção recusada (ex.: 42501) não some em silêncio: 200 com bookkeepingFailed", async () => {
    const { default: webpush } = await import("web-push");
    const WebPushError = (webpush as unknown as { WebPushError: new (s: number) => Error })
      .WebPushError;
    mocks.writeError = { code: "42501" };
    mocks.rpc.mockResolvedValue({ data: [target("gone"), target("ok")], error: null });
    mocks.sendNotification.mockImplementation(async (sub: { endpoint: string }) => {
      if (sub.endpoint.endsWith("gone")) throw new WebPushError(410);
      return { statusCode: 201 };
    });
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await GET(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      targets: 2,
      sent: 1,
      removed: 1,
      failed: 0,
      skipped: 0,
      bookkeepingFailed: 2,
    });
    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(String(errorLog.mock.calls[0]?.[0])).not.toMatch(/fcm|gone|ok|https?:/);
  });
});
