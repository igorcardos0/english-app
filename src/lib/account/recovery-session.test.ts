import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  claims: null as Record<string, unknown> | null,
  error: null as { message: string } | null,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () =>
        state.error
          ? { data: null, error: state.error }
          : { data: state.claims ? { claims: state.claims } : null, error: null },
    },
  }),
}));

const { hasRecoverySession } = await import("./recovery-session");

const NOW = 1_800_000_000;

beforeEach(() => {
  state.claims = null;
  state.error = null;
});

describe("hasRecoverySession (SR-FE-13)", () => {
  it("accepts a recent login from the recovery e-mail link (PKCE 'recovery' or token_hash 'otp')", async () => {
    state.claims = { sub: "u1", amr: [{ method: "recovery", timestamp: NOW - 120 }] };
    await expect(hasRecoverySession(NOW)).resolves.toBe(true);
    state.claims = { sub: "u1", amr: [{ method: "otp", timestamp: NOW - 120 }] };
    await expect(hasRecoverySession(NOW)).resolves.toBe(true);
  });

  it("refuses a normal password session, an old recovery and missing claims", async () => {
    state.claims = { sub: "u1", amr: [{ method: "password", timestamp: NOW - 10 }] };
    await expect(hasRecoverySession(NOW)).resolves.toBe(false);
    state.claims = { sub: "u1", amr: [{ method: "recovery", timestamp: NOW - 2 * 60 * 60 }] };
    await expect(hasRecoverySession(NOW)).resolves.toBe(false);
    state.claims = { sub: "u1", amr: "recovery" };
    await expect(hasRecoverySession(NOW)).resolves.toBe(false);
    state.claims = null;
    await expect(hasRecoverySession(NOW)).resolves.toBe(false);
    state.error = { message: "invalid JWT" };
    await expect(hasRecoverySession(NOW)).resolves.toBe(false);
  });
});
