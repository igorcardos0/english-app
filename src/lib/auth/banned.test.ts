import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  deleted: [] as string[],
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [{ name: "sb-local-auth-token" }, { name: "bt-theme" }],
    delete: (name: string) => mocks.deleted.push(name),
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signOut: mocks.signOut } }),
}));

const { handleAccountBanned, isAccountBanned } = await import("./banned");

beforeEach(() => {
  mocks.signOut.mockReset().mockResolvedValue({ error: null });
  mocks.redirect.mockClear();
  mocks.deleted.length = 0;
});

describe("isAccountBanned (D-A5)", () => {
  it("recognises only P0001 ACCOUNT_BANNED", () => {
    expect(isAccountBanned({ code: "P0001", message: "ACCOUNT_BANNED" })).toBe(true);
    expect(isAccountBanned({ code: "P0001", message: " ACCOUNT_BANNED " })).toBe(true);
    expect(isAccountBanned({ code: "P0001", message: "CHAT_SUSPENDED" })).toBe(false);
    expect(isAccountBanned({ code: "42501", message: "ACCOUNT_BANNED" })).toBe(false);
    expect(isAccountBanned({ message: "ACCOUNT_BANNED" })).toBe(false);
    expect(isAccountBanned(null)).toBe(false);
    expect(isAccountBanned("ACCOUNT_BANNED")).toBe(false);
  });
});

describe("handleAccountBanned", () => {
  it("signs out this device and goes to /conta-bloqueada", async () => {
    await expect(handleAccountBanned()).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.deleted).toEqual([]);
  });

  it("clears the sb-* cookies when the Auth call fails", async () => {
    mocks.signOut.mockRejectedValue(new Error("network"));
    await expect(handleAccountBanned()).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
    expect(mocks.deleted).toEqual(["sb-local-auth-token"]);
  });
});
