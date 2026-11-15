import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, findQueries, opsOf, p0001 } from "@/lib/testing/supabase-fake";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({
  order: [] as string[],
  requireUser: vi.fn(),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
  createClient: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => {
    mocks.order.push("requireUser");
    return mocks.requireUser();
  },
}));
vi.mock("@/lib/auth/banned", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return {
    isAccountBanned: actual.isAccountBanned,
    handleAccountBanned: mocks.handleAccountBanned,
  };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const actions = await import("./actions");

const ME = "11111111-1111-4111-8111-111111111111";
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc123";
const KEYS = { p256dh: "B".repeat(87), auth: "a".repeat(22) };

beforeEach(() => {
  fake.reset();
  mocks.order.length = 0;
  mocks.requireUser.mockReset().mockResolvedValue({ id: ME, email: null, aal: "aal1" });
  mocks.handleAccountBanned.mockClear();
  mocks.createClient.mockReset().mockImplementation(async () => {
    mocks.order.push("createClient");
    return fake.client;
  });
});

describe("savePushSubscriptionAction (SR-FE-21)", () => {
  it("saves through the RPC with the user agent capped at 200 characters and returns only { ok }", async () => {
    fake.onRpc(() => ({ data: "subscription-id" }));
    await expect(
      actions.savePushSubscriptionAction({
        endpoint: ENDPOINT,
        keys: KEYS,
        userAgent: "U".repeat(300),
      }),
    ).resolves.toEqual({ ok: true });
    expect(fake.rpcCalls).toEqual([
      {
        name: "save_push_subscription",
        args: {
          p_endpoint: ENDPOINT,
          p_p256dh: KEYS.p256dh,
          p_auth_key: KEYS.auth,
          p_user_agent: "U".repeat(200),
        },
      },
    ]);
    expect(mocks.order).toEqual(["requireUser", "createClient"]);
  });

  it("omits the user agent when absent", async () => {
    await actions.savePushSubscriptionAction({ endpoint: ENDPOINT, keys: KEYS });
    expect(fake.rpcCalls[0]?.args).toMatchObject({ p_user_agent: undefined });
  });

  it.each([
    ["an internal host (SSRF)", { endpoint: "https://169.254.169.254/latest", keys: KEYS }],
    ["a look-alike host", { endpoint: "https://fcm.googleapis.com.evil.example/x", keys: KEYS }],
    ["plain http", { endpoint: "http://fcm.googleapis.com/x", keys: KEYS }],
    ["a short p256dh", { endpoint: ENDPOINT, keys: { ...KEYS, p256dh: "B".repeat(86) } }],
    ["a non-base64url auth key", { endpoint: ENDPOINT, keys: { ...KEYS, auth: "+".repeat(22) } }],
    ["an extra key", { endpoint: ENDPOINT, keys: KEYS, userId: ME }],
    ["a user agent over 500", { endpoint: ENDPOINT, keys: KEYS, userAgent: "U".repeat(501) }],
  ])("refuses %s without calling the database", async (_label, input) => {
    await expect(actions.savePushSubscriptionAction(input)).resolves.toEqual({ ok: false });
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("checks the session first", async () => {
    mocks.requireUser.mockRejectedValue(new Error("NEXT_REDIRECT:/entrar"));
    await expect(
      actions.savePushSubscriptionAction({ endpoint: ENDPOINT, keys: KEYS }),
    ).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(mocks.order).toEqual(["requireUser"]);
  });

  it("returns { ok: false } on DB or network errors and redirects a banned account", async () => {
    fake.onRpc(() => ({ error: p0001("INVALID_ARGUMENT") }));
    await expect(
      actions.savePushSubscriptionAction({ endpoint: ENDPOINT, keys: KEYS }),
    ).resolves.toEqual({ ok: false });
    fake.onRpc(() => {
      throw new Error("offline");
    });
    await expect(
      actions.savePushSubscriptionAction({ endpoint: ENDPOINT, keys: KEYS }),
    ).resolves.toEqual({ ok: false });
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(
      actions.savePushSubscriptionAction({ endpoint: ENDPOINT, keys: KEYS }),
    ).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("deletePushSubscriptionAction / hasPushSubscriptionAction", () => {
  it("deletes only my own row for that endpoint (idempotent)", async () => {
    await expect(actions.deletePushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toEqual({
      ok: true,
    });
    expect(opsOf(findQueries(fake, "push_subscriptions")[0])).toEqual([
      "delete()",
      `eq(user_id,${ME})`,
      `eq(endpoint,${ENDPOINT})`,
    ]);
  });

  it("delete: invalid endpoint, DB error and network failure", async () => {
    await expect(
      actions.deletePushSubscriptionAction({ endpoint: "https://evil.example/x" }),
    ).resolves.toEqual({
      ok: false,
    });
    expect(fake.queries).toHaveLength(0);
    fake.onQuery(() => ({ error: { code: "42501", message: "rls" } }));
    await expect(actions.deletePushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toEqual({
      ok: false,
    });
    fake.onQuery(() => {
      throw new Error("offline");
    });
    await expect(actions.deletePushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toEqual({
      ok: false,
    });
  });

  it("has: counts my rows for that endpoint", async () => {
    fake.onQuery(() => ({ count: 1 }));
    await expect(actions.hasPushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toBe(true);
    expect(opsOf(findQueries(fake, "push_subscriptions")[0])).toEqual([
      'select(id,{"count":"exact","head":true})',
      `eq(user_id,${ME})`,
      `eq(endpoint,${ENDPOINT})`,
    ]);
    fake.onQuery(() => ({ count: 0 }));
    await expect(actions.hasPushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toBe(false);
    fake.onQuery(() => ({ count: null }));
    await expect(actions.hasPushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toBe(false);
  });

  it("has: false for invalid input, errors and failures", async () => {
    await expect(actions.hasPushSubscriptionAction({ endpoint: 1 })).resolves.toBe(false);
    fake.onQuery(() => ({ count: 3, error: { code: "XX000", message: "x" } }));
    await expect(actions.hasPushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toBe(false);
    fake.onQuery(() => {
      throw new Error("offline");
    });
    await expect(actions.hasPushSubscriptionAction({ endpoint: ENDPOINT })).resolves.toBe(false);
  });
});
