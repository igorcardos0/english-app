import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Fábricas do cliente Supabase (SR-FE-01/02/04): chave certa em cada lado, cookie Secure em https, sessão não
 * persistida no cliente admin e cookies só-leitura tolerados no Server Component.
 */
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn<(...args: unknown[]) => { kind: string }>(() => ({ kind: "server" })),
  createBrowserClient: vi.fn<(...args: unknown[]) => { kind: string }>(() => ({ kind: "browser" })),
  createClient: vi.fn<(...args: unknown[]) => { kind: string }>(() => ({ kind: "admin" })),
  store: {
    getAll: vi.fn(() => [{ name: "sb-ref-auth-token", value: "v" }]),
    set: vi.fn(),
  },
  publicEnv: {
    NEXT_PUBLIC_SUPABASE_URL: "https://ref.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    NEXT_PUBLIC_SITE_URL: "https://bitenglish.example",
  },
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: mocks.createServerClient,
  createBrowserClient: mocks.createBrowserClient,
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));
vi.mock("next/headers", () => ({ cookies: async () => mocks.store }));
vi.mock("@/lib/env", () => ({
  getPublicEnv: () => mocks.publicEnv,
  getServerEnv: () => ({ ...mocks.publicEnv, SUPABASE_SECRET_KEY: "sb_secret_test" }),
}));

type CookieAdapter = {
  getAll: () => unknown;
  setAll: (cookies: { name: string; value: string; options: object }[]) => void;
};

beforeEach(() => {
  mocks.createServerClient.mockClear();
  mocks.createBrowserClient.mockClear();
  mocks.createClient.mockClear();
  mocks.store.set.mockReset();
  mocks.publicEnv.NEXT_PUBLIC_SITE_URL = "https://bitenglish.example";
});

describe("server client", () => {
  it("uses the publishable key, request cookies and Secure cookies on https", async () => {
    const { createClient } = await import("./server");
    await createClient();
    const [url, key, options] = mocks.createServerClient.mock.calls[0] as [
      string,
      string,
      { cookieOptions: { secure: boolean }; cookies: CookieAdapter },
    ];
    expect(url).toBe("https://ref.supabase.co");
    expect(key).toBe("sb_publishable_test");
    expect(options.cookieOptions).toEqual({ secure: true });
    expect(options.cookies.getAll()).toEqual([{ name: "sb-ref-auth-token", value: "v" }]);
    options.cookies.setAll([{ name: "sb-a", value: "1", options: { path: "/" } }]);
    expect(mocks.store.set).toHaveBeenCalledWith("sb-a", "1", { path: "/" });
  });

  it("does not mark cookies Secure on http://localhost and tolerates read-only cookies", async () => {
    mocks.publicEnv.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
    mocks.store.set.mockImplementation(() => {
      throw new Error("Cookies can only be modified in a Server Action");
    });
    const { createClient } = await import("./server");
    await createClient();
    const [, , options] = mocks.createServerClient.mock.calls[0] as [
      string,
      string,
      { cookieOptions: { secure: boolean }; cookies: CookieAdapter },
    ];
    expect(options.cookieOptions.secure).toBe(false);
    expect(() => options.cookies.setAll([{ name: "sb-a", value: "1", options: {} }])).not.toThrow();
  });
});

describe("admin client (secret key, server-only)", () => {
  it("uses the secret key without persisting or refreshing a session", async () => {
    const { createAdminClient } = await import("./admin");
    createAdminClient();
    expect(mocks.createClient).toHaveBeenCalledWith("https://ref.supabase.co", "sb_secret_test", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  });
});

describe("browser client", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("refuses a missing or secret key (SR-FE-01)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ref.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_secret_leaked");
    const { createClient } = await import("./client");
    expect(() => createClient()).toThrow("Supabase do navegador sem configuração pública válida.");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(() => createClient()).toThrow();
    expect(mocks.createBrowserClient).not.toHaveBeenCalled();
  });

  it("is a singleton with lax, non-Secure cookies on http (jsdom)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ref.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    const { createClient } = await import("./client");
    const first = createClient();
    const second = createClient();
    expect(first).toBe(second);
    expect(mocks.createBrowserClient).toHaveBeenCalledTimes(1);
    expect(mocks.createBrowserClient).toHaveBeenCalledWith("https://ref.supabase.co", "sb_publishable_test", {
      cookieOptions: { secure: false, sameSite: "lax", path: "/" },
      isSingleton: true,
    });
  });
});
