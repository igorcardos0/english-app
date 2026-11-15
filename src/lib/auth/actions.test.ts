import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireUser: vi.fn(),
  signOut: vi.fn(),
  createClient: vi.fn(),
  cookies: [] as { name: string }[],
  deleted: [] as string[],
  cookiesFail: false,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/headers", () => ({
  cookies: async () => {
    if (mocks.cookiesFail) throw new Error("cookies() outside a request");
    return {
      getAll: () => mocks.cookies,
      delete: (name: string) => {
        mocks.deleted.push(name);
      },
    };
  },
}));
vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => {
    mocks.order.push("requireUser");
    return mocks.requireUser();
  },
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const { signOutAction, signOutEverywhereAction } = await import("./actions");

beforeEach(() => {
  mocks.order.length = 0;
  mocks.deleted.length = 0;
  mocks.cookiesFail = false;
  mocks.cookies = [
    { name: "sb-ref-auth-token" },
    { name: "sb-ref-auth-token.1" },
    { name: "bt-theme" },
  ];
  mocks.requireUser.mockReset().mockResolvedValue({ id: "u1", email: null, aal: "aal1" });
  mocks.signOut.mockReset().mockResolvedValue({ error: null });
  mocks.createClient.mockReset().mockImplementation(async () => {
    mocks.order.push("createClient");
    return { auth: { signOut: mocks.signOut } };
  });
});

describe("signOutAction / signOutEverywhereAction", () => {
  it("signs out this device only and goes to /entrar?aviso=saiu", async () => {
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/entrar?aviso=saiu");
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.order).toEqual(["requireUser", "createClient"]);
    expect(mocks.deleted).toEqual([]);
  });

  it("revokes every session with scope global (SR-FE-14)", async () => {
    await expect(signOutEverywhereAction()).rejects.toThrow("NEXT_REDIRECT:/entrar?aviso=saiu");
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "global" });
  });

  it("never fails for the user: an Auth error clears only the sb-* cookies", async () => {
    mocks.signOut.mockResolvedValue({ error: { name: "AuthApiError", status: 500 } });
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/entrar?aviso=saiu");
    expect(mocks.deleted).toEqual(["sb-ref-auth-token", "sb-ref-auth-token.1"]);
  });

  it("clears the cookies on a network failure and still redirects when cookies are unavailable", async () => {
    mocks.signOut.mockRejectedValue(new Error("fetch failed"));
    await expect(signOutEverywhereAction()).rejects.toThrow("NEXT_REDIRECT:/entrar?aviso=saiu");
    expect(mocks.deleted).toEqual(["sb-ref-auth-token", "sb-ref-auth-token.1"]);
    mocks.cookiesFail = true;
    mocks.deleted.length = 0;
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/entrar?aviso=saiu");
    expect(mocks.deleted).toEqual([]);
  });

  it("requires a session", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
});
