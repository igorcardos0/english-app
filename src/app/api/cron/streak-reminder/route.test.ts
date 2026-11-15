// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const SECRET = "s".repeat(43);
const P256DH = `B${"a".repeat(86)}`;
const AUTH = "abcdefghijklmnopqrstuv";

const mocks = vi.hoisted(() => ({
  env: {} as Record<string, unknown>,
  sendNotification: vi.fn(),
  /** `claim_streak_reminder_targets` → linhas devolvidas por `targets`. */
  targets: [] as unknown[],
  /** Erro da RPC `record_push_results` (ex.: INVALID_ARGUMENT, rede). */
  recordError: null as null | { code: string; message: string },
  rpc: vi.fn(),
  /** Tabelas tocadas diretamente (deve ficar vazio: a secret key não tem DML em `public`). */
  tables: [] as string[],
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

/** Cliente admin fake: só RPCs. Qualquer `from()` é registrado (a rota não pode escrever em tabela). */
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: mocks.rpc,
    from: (table: string) => {
      mocks.tables.push(table);
      throw new Error(`acesso direto a ${table}`);
    },
  }),
}));

function serveRpc(name: string) {
  if (name === "claim_streak_reminder_targets") return { data: mocks.targets, error: null };
  if (name === "record_push_results") {
    return mocks.recordError
      ? { data: null, error: mocks.recordError }
      : { data: { ok: 1, failed: 0, purged: 0, gone: 0 }, error: null };
  }
  return { data: null, error: { code: "PGRST202", message: `rpc desconhecida ${name}` } };
}

/** Chamadas a `record_push_results` (argumentos). */
function recordCalls(): { p_ok: string[]; p_failed: string[]; p_gone: string[] }[] {
  return mocks.rpc.mock.calls
    .filter(([name]) => name === "record_push_results")
    .map(([, args]) => args as { p_ok: string[]; p_failed: string[]; p_gone: string[] });
}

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
  mocks.targets = [];
  mocks.recordError = null;
  mocks.tables.length = 0;
  mocks.rpc.mockReset().mockImplementation(async (name: string) => serveRpc(name));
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
    mocks.targets = [target("s1")];
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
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
    // sucesso: 1 chamada a record_push_results (last_success_at + failure_count = 0 no banco)
    expect(recordCalls()).toEqual([{ p_ok: ["s1"], p_failed: [], p_gone: [] }]);
    expect(mocks.tables).toEqual([]);
    // log só com as contagens da RPC, sem endpoint, chave ou id
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0]?.[1]).toEqual({ ok: 1, failed: 0, purged: 0, gone: 0 });
    expect(JSON.stringify(info.mock.calls)).not.toMatch(/fcm|s1|https?:/);
    info.mockRestore();
  });

  it("sem alvos: nenhuma chamada a record_push_results", async () => {
    const response = await GET(request(`Bearer ${SECRET}`));
    expect(await response.json()).toEqual({
      targets: 0,
      sent: 0,
      removed: 0,
      failed: 0,
      skipped: 0,
    });
    expect(recordCalls()).toEqual([]);
  });

  it("payload sem dado pessoal (nome, sequência, e-mail, id)", () => {
    const text = JSON.stringify(REMINDER_PAYLOAD);
    expect(text).not.toMatch(/\d+ dias|@|u-s1|\{n\}/);
    expect(REMINDER_PAYLOAD.url).toBe("/inicio");
  });

  it("410/404 → p_gone, outra falha → p_failed, sucesso → p_ok, numa única chamada", async () => {
    const { default: webpush } = await import("web-push");
    const WebPushError = (webpush as unknown as { WebPushError: new (s: number) => Error })
      .WebPushError;
    mocks.targets = [target("gone410"), target("gone404"), target("boom"), target("ok")];
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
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
    const calls = recordCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.p_gone.toSorted()).toEqual(["gone404", "gone410"]);
    expect(calls[0]?.p_failed).toEqual(["boom"]);
    expect(calls[0]?.p_ok).toEqual(["ok"]);
    expect(mocks.rpc).toHaveBeenCalledTimes(2); // claim + record
    expect(mocks.tables).toEqual([]);
    info.mockRestore();
  });

  it("revalida o endpoint antes do POST: fora da allow-list nunca é chamado", async () => {
    mocks.targets = [target("ssrf", "https://169.254.169.254/latest/meta-data")];
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const body = await (await GET(request(`Bearer ${SECRET}`))).json();
    expect(body).toMatchObject({ targets: 1, sent: 0, skipped: 1 });
    expect(mocks.sendNotification).not.toHaveBeenCalled();
    // conta como falha transitória (failure_count + 1; o banco expurga com ≥ 5)
    expect(recordCalls()).toEqual([{ p_ok: [], p_failed: ["ssrf"], p_gone: [] }]);
    info.mockRestore();
  });

  it("record_push_results recusada não some em silêncio: 200 com bookkeepingFailed = 1", async () => {
    const { default: webpush } = await import("web-push");
    const WebPushError = (webpush as unknown as { WebPushError: new (s: number) => Error })
      .WebPushError;
    mocks.recordError = { code: "P0001", message: "INVALID_ARGUMENT" };
    mocks.targets = [target("gone"), target("ok")];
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
      bookkeepingFailed: 1,
    });
    expect(recordCalls()).toHaveLength(1);
    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(String(errorLog.mock.calls[0]?.[0])).not.toMatch(/fcm|gone|ok|https?:/);
    errorLog.mockRestore();
  });
});

describe("GET /api/cron/streak-reminder — bookkeepingFailed só com erro da RPC", () => {
  it("RPC ok: sem o campo, mesmo com 404/410 e falhas transitórias", async () => {
    const { default: webpush } = await import("web-push");
    const WebPushError = (webpush as unknown as { WebPushError: new (s: number) => Error })
      .WebPushError;
    mocks.targets = [target("gone"), target("boom")];
    mocks.sendNotification.mockImplementation(async (sub: { endpoint: string }) => {
      throw new WebPushError(sub.endpoint.endsWith("gone") ? 410 : 503);
    });
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const body = await (await GET(request(`Bearer ${SECRET}`))).json();
    expect(body).toEqual({ targets: 2, sent: 0, removed: 1, failed: 1, skipped: 0 });
    expect(errorLog).not.toHaveBeenCalled();
    info.mockRestore();
    errorLog.mockRestore();
  });

  it("RPC que lança (rede) também conta como bookkeepingFailed", async () => {
    mocks.targets = [target("ok")];
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "record_push_results") throw new Error("fetch failed");
      return serveRpc(name);
    });
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await GET(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ sent: 1, bookkeepingFailed: 1 });
    expect(errorLog).toHaveBeenCalledTimes(1);
    errorLog.mockRestore();
  });
});
