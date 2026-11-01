import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const navigation = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("next/navigation", () => navigation);

type Claims = { sub: string; email?: string; aal: string } | null;
type FakeState = {
  claims: Claims;
  claimsError: { message: string } | null;
  profile: Record<string, unknown> | null;
  totp: Array<{ id: string; status: string }>;
  factorsError: { message: string } | null;
  isAdmin: boolean | null;
  isAdminError: { code: string; message: string } | null;
};

const state: FakeState = {
  claims: null,
  claimsError: null,
  profile: null,
  totp: [],
  factorsError: null,
  isAdmin: null,
  isAdminError: null,
};

const calls = { getSession: 0, getClaims: 0, rpc: [] as string[] };

function fakeClient() {
  return {
    auth: {
      getSession: () => {
        calls.getSession += 1;
        throw new Error("unverified session read must never be used on the server");
      },
      getClaims: async () => {
        calls.getClaims += 1;
        if (state.claimsError) return { data: null, error: state.claimsError };
        if (!state.claims) return { data: null, error: null };
        return {
          data: { claims: state.claims, header: {}, signature: new Uint8Array() },
          error: null,
        };
      },
      mfa: {
        listFactors: async () =>
          state.factorsError
            ? { data: null, error: state.factorsError }
            : { data: { all: state.totp, totp: state.totp, phone: [] }, error: null },
      },
    },
    from: (table: string) => {
      expect(table).toBe("profiles");
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: state.profile, error: null }),
      };
      return query;
    },
    rpc: async (name: string) => {
      calls.rpc.push(name);
      return { data: state.isAdmin, error: state.isAdminError };
    },
  };
}

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fakeClient() }));

const { getMyProfile, getSessionUser, requireAdmin, requireUser } = await import("./dal");

const USER_ID = "11111111-1111-4111-8111-111111111111";

function profileRow(role: "student" | "admin") {
  return {
    id: USER_ID,
    display_name: "Igor",
    avatar_key: "avatar-03",
    daily_goal_minutes: 15,
    role,
    onboarded_at: "2026-11-01T10:00:00Z",
  };
}

beforeEach(() => {
  Object.assign(state, {
    claims: null,
    claimsError: null,
    profile: null,
    totp: [],
    factorsError: null,
    isAdmin: null,
    isAdminError: null,
  });
  calls.getSession = 0;
  calls.getClaims = 0;
  calls.rpc = [];
  navigation.notFound.mockClear();
  navigation.redirect.mockClear();
});

describe("getSessionUser", () => {
  it("returns null without claims or when the JWT does not verify", async () => {
    await expect(getSessionUser()).resolves.toBeNull();
    state.claimsError = { message: "invalid JWT signature" };
    await expect(getSessionUser()).resolves.toBeNull();
  });

  it("maps verified claims and never reads the unverified session", async () => {
    state.claims = { sub: USER_ID, email: "aluno@bitenglish.test", aal: "aal1" };
    await expect(getSessionUser()).resolves.toEqual({
      id: USER_ID,
      email: "aluno@bitenglish.test",
      aal: "aal1",
    });
    state.claims = { sub: USER_ID, aal: "aal2" };
    await expect(getSessionUser()).resolves.toEqual({ id: USER_ID, email: null, aal: "aal2" });
    state.claims = { sub: USER_ID, aal: "weird" };
    await expect(getSessionUser()).resolves.toMatchObject({ aal: "aal1" });
    expect(calls.getSession).toBe(0);
    expect(calls.getClaims).toBeGreaterThan(0);
  });
});

describe("requireUser", () => {
  it("redirects to /entrar without a session", async () => {
    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT:/entrar");
  });

  it("returns the session user", async () => {
    state.claims = { sub: USER_ID, aal: "aal1" };
    await expect(requireUser()).resolves.toMatchObject({ id: USER_ID });
  });
});

describe("getMyProfile", () => {
  it("maps the profile row to the DTO", async () => {
    state.claims = { sub: USER_ID, aal: "aal1" };
    state.profile = profileRow("student");
    await expect(getMyProfile()).resolves.toEqual({
      id: USER_ID,
      displayName: "Igor",
      avatarKey: "avatar-03",
      dailyGoalMinutes: 15,
      role: "student",
      onboardedAt: "2026-11-01T10:00:00Z",
    });
  });

  it("returns null without a session or without a row", async () => {
    await expect(getMyProfile()).resolves.toBeNull();
    state.claims = { sub: USER_ID, aal: "aal1" };
    await expect(getMyProfile()).resolves.toBeNull();
  });
});

describe("requireAdmin (SR-FE-07/08)", () => {
  it("404 without a session", async () => {
    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(navigation.redirect).not.toHaveBeenCalled();
  });

  it("404 for a student, even at aal2", async () => {
    state.claims = { sub: USER_ID, aal: "aal2" };
    state.profile = profileRow("student");
    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(calls.rpc).toEqual([]);
  });

  it("admin at aal1 WITH a verified TOTP factor → MFA challenge", async () => {
    state.claims = { sub: USER_ID, aal: "aal1" };
    state.profile = profileRow("admin");
    state.totp = [{ id: "f1", status: "verified" }];
    await expect(requireAdmin()).rejects.toThrow("NEXT_REDIRECT:/entrar/verificacao?voltar=/admin");
  });

  it("admin at aal1 WITHOUT a verified factor → factor enrollment", async () => {
    state.claims = { sub: USER_ID, aal: "aal1" };
    state.profile = profileRow("admin");
    state.totp = [{ id: "f1", status: "unverified" }];
    await expect(requireAdmin()).rejects.toThrow(
      "NEXT_REDIRECT:/perfil/configuracoes/seguranca?voltar=/admin",
    );
    state.totp = [];
    state.factorsError = { message: "network" };
    await expect(requireAdmin()).rejects.toThrow(
      "NEXT_REDIRECT:/perfil/configuracoes/seguranca?voltar=/admin",
    );
  });

  it("admin at aal2 and is_admin() = true → ok", async () => {
    state.claims = { sub: USER_ID, aal: "aal2" };
    state.profile = profileRow("admin");
    state.isAdmin = true;
    await expect(requireAdmin()).resolves.toEqual({ id: USER_ID, email: null, aal: "aal2" });
    expect(calls.rpc).toEqual(["is_admin"]);
  });

  it("admin at aal2 but the database says no → 404", async () => {
    state.claims = { sub: USER_ID, aal: "aal2" };
    state.profile = profileRow("admin");
    state.isAdmin = false;
    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");
    state.isAdmin = null;
    state.isAdminError = { code: "PGRST202", message: "function not found" };
    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
