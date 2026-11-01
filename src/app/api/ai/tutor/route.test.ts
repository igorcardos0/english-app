// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const SITE = "http://localhost:3100";

const mocks = vi.hoisted(() => ({
  status: { envEnabled: false, keyConfigured: false },
  user: { id: "u1", email: "a@b.test", aal: "aal1" } as unknown,
  settingsEnabled: true,
  quota: { data: true as unknown, error: null as unknown },
  constructor: vi.fn(),
  create: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/ai/availability", () => ({ getAiServerStatus: () => mocks.status }));
vi.mock("@/lib/env", () => ({
  getServerEnv: () => ({ NEXT_PUBLIC_SITE_URL: SITE, ANTHROPIC_API_KEY: "sk-ant-test" }),
}));
vi.mock("@/lib/auth/dal", () => ({ getSessionUser: async () => mocks.user }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { ai_tutor_enabled: mocks.settingsEnabled },
            error: null,
          }),
        }),
      }),
    }),
    rpc: async (fn: string) => {
      mocks.rpc(fn);
      return mocks.quota;
    },
  }),
}));
vi.mock("@anthropic-ai/sdk", () => {
  class Anthropic {
    messages = { create: mocks.create };
    constructor(options: unknown) {
      mocks.constructor(options);
    }
  }
  return { default: Anthropic, Anthropic };
});

const fetchSpy = vi.fn(async () => new Response("{}"));
const { POST } = await import("./route");
const { TUTOR_MESSAGES, TUTOR_SYSTEM_PROMPT } = await import("@/lib/ai/tutor");

function post(body: unknown, origin: string | null = SITE) {
  const headers = new Headers({ "content-type": "application/json" });
  if (origin) headers.set("origin", origin);
  return new Request(`${SITE}/api/ai/tutor`, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const reply = (text: string, stop_reason = "end_turn") => ({
  stop_reason,
  content: [
    { type: "thinking", thinking: "" },
    { type: "text", text },
  ],
});

beforeEach(() => {
  vi.stubGlobal("fetch", fetchSpy);
  fetchSpy.mockClear();
  mocks.status = { envEnabled: true, keyConfigured: true };
  mocks.user = { id: "u1", email: "a@b.test", aal: "aal1" };
  mocks.settingsEnabled = true;
  mocks.quota = { data: true, error: null };
  mocks.constructor.mockClear();
  mocks.create.mockReset().mockResolvedValue(reply("Great! You learned new words today."));
  mocks.rpc.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("POST /api/ai/tutor — flag desligada (SR-FE-23)", () => {
  it("404 sem nenhuma requisição de saída e sem construir o SDK", async () => {
    for (const status of [
      { envEnabled: false, keyConfigured: false },
      { envEnabled: true, keyConfigured: false },
      { envEnabled: false, keyConfigured: true },
    ]) {
      mocks.status = status;
      const response = await POST(post({ message: "Hello" }));
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mocks.constructor).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("settings.ai_tutor_enabled = false → 404 (sem cota, sem SDK)", async () => {
    mocks.settingsEnabled = false;
    expect((await POST(post({ message: "Hello" }))).status).toBe(404);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.constructor).not.toHaveBeenCalled();
  });
});

describe("POST /api/ai/tutor — guardas", () => {
  it("Origin diferente → 403; sem sessão → 401", async () => {
    expect((await POST(post({ message: "Hi" }, "https://evil.example"))).status).toBe(403);
    expect((await POST(post({ message: "Hi" }, null))).status).toBe(403);
    mocks.user = null;
    const response = await POST(post({ message: "Hi" }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(mocks.constructor).not.toHaveBeenCalled();
  });

  it("corpo inválido → 400 (501 caracteres, histórico > 10, campo extra, JSON quebrado)", async () => {
    const turns = Array.from({ length: 12 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: "hi",
    }));
    for (const body of [
      { message: "a".repeat(501) },
      { message: "" },
      { message: "ok", history: turns },
      { message: "ok", extra: true },
      { message: "ok", history: [{ role: "assistant", content: "x" }] },
      "{not json",
    ]) {
      expect((await POST(post(body))).status, JSON.stringify(body)).toBe(400);
    }
    expect((await POST(post({ message: "a".repeat(500) }))).status).toBe(200);
  });

  it("palavrão ou contato na entrada → 422 com mensagem amigável", async () => {
    for (const message of [
      "you are a f.u.c.k",
      "que porra",
      "me chama no zap 11 98765-4321",
      "www.x.com",
    ]) {
      const response = await POST(post({ message }));
      expect(response.status, message).toBe(422);
      expect((await response.json()).message).toBe(TUTOR_MESSAGES.blocked);
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("cota esgotada → 429 sem chamada ao SDK; ACCOUNT_BANNED → 403", async () => {
    mocks.quota = { data: false, error: null };
    expect((await POST(post({ message: "Hello" }))).status).toBe(429);
    mocks.quota = { data: null, error: { code: "P0001", message: "ACCOUNT_BANNED" } };
    expect((await POST(post({ message: "Hello" }))).status).toBe(403);
    expect(mocks.constructor).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("POST /api/ai/tutor — chamada ao modelo (SR-FE-24/25)", () => {
  it("caminho feliz: parâmetros fixos, sem tools/sampling/prefill, texto delimitado", async () => {
    const response = await POST(
      post({
        message: "I goed to school",
        history: [
          { role: "user", content: "Hi" },
          { role: "assistant", content: "Hi! What did you learn today?" },
        ],
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ reply: "Great! You learned new words today." });
    expect(mocks.constructor).toHaveBeenCalledWith({
      apiKey: "sk-ant-test",
      timeout: 20_000,
      maxRetries: 0,
    });
    const params = mocks.create.mock.calls[0]![0] as Record<string, unknown>;
    expect(params).toMatchObject({
      model: "claude-haiku-5-5",
      max_tokens: 512,
      thinking: { type: "disabled" },
      system: TUTOR_SYSTEM_PROMPT,
    });
    for (const key of ["tools", "tool_choice", "temperature", "top_p", "top_k"]) {
      expect(params).not.toHaveProperty(key);
    }
    const messages = params.messages as { role: string; content: string }[];
    expect(messages.at(-1)).toEqual({
      role: "user",
      content: "<student_message>I goed to school</student_message>",
    });
    expect(messages[0]!.content).toBe("<student_message>Hi</student_message>");
    // Nenhum dado pessoal no prompt.
    expect(JSON.stringify(params)).not.toMatch(/a@b\.test|u1/);
  });

  it("refusal → resposta neutra; palavrão na saída → resposta neutra; HTML sai literal", async () => {
    mocks.create.mockResolvedValueOnce(reply("", "refusal"));
    expect(await (await POST(post({ message: "Hello" }))).json()).toEqual({
      reply: TUTOR_MESSAGES.neutral,
    });
    mocks.create.mockResolvedValueOnce(reply("This is bullshit"));
    expect(await (await POST(post({ message: "Hello" }))).json()).toEqual({
      reply: TUTOR_MESSAGES.neutral,
    });
    mocks.create.mockResolvedValueOnce(reply("<script>alert(1)</script> nice"));
    expect(await (await POST(post({ message: "Hello" }))).json()).toEqual({
      reply: "<script>alert(1)</script> nice",
    });
  });

  it("erro do SDK → 502 genérico, sem o texto do aluno no log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.create.mockRejectedValueOnce(new Error("upstream"));
    const response = await POST(post({ message: "segredo do aluno" }));
    expect(response.status).toBe(502);
    expect(JSON.stringify(log.mock.calls)).not.toContain("segredo do aluno");
  });
});
