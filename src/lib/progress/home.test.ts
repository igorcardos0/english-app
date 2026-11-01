import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  maybeSingle: vi.fn(),
  eqResult: vi.fn(),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  // Sem cache por requisição nos testes: cada chamada lê de novo.
  return { ...actual, cache: <T>(fn: T) => fn };
});
vi.mock("@/lib/auth/dal", () => ({
  requireUser: async () => ({ id: "u1", email: null, aal: "aal1" }),
}));
vi.mock("@/lib/auth/banned", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return {
    isAccountBanned: actual.isAccountBanned,
    handleAccountBanned: mocks.handleAccountBanned,
  };
});
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mocks.rpc,
    from: (table: string) => {
      mocks.from(table);
      return {
        select: () => ({
          eq: (column: string, value: string) => {
            const result = mocks.eqResult(column, value);
            return Object.assign(Promise.resolve(result), { maybeSingle: mocks.maybeSingle });
          },
        }),
      };
    },
  }),
}));

const { getHomeSummary, getMyAchievements, getProfileStats } = await import("./home");
const { NEW_STUDENT_ROW } = await import("./test-data");

beforeEach(() => {
  mocks.rpc.mockReset();
  mocks.from.mockReset();
  mocks.maybeSingle.mockReset();
  mocks.eqResult.mockReset();
  mocks.handleAccountBanned.mockClear();
});

describe("getHomeSummary", () => {
  it("validates and maps the RPC payload", async () => {
    mocks.rpc.mockResolvedValue({ data: NEW_STUDENT_ROW, error: null });
    const result = await getHomeSummary();
    expect(mocks.rpc).toHaveBeenCalledWith("get_home_summary");
    expect(result.ok && result.summary.displayName).toBe("Ana");
    expect(result.ok && result.summary.continue?.stageId).toBe("s1");
  });

  it("returns ok:false for errors, thrown clients and unexpected payloads", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "denied" } });
    await expect(getHomeSummary()).resolves.toEqual({ ok: false });
    mocks.rpc.mockRejectedValue(new Error("network"));
    await expect(getHomeSummary()).resolves.toEqual({ ok: false });
    mocks.rpc.mockResolvedValue({ data: { nope: true }, error: null });
    await expect(getHomeSummary()).resolves.toEqual({ ok: false });
  });

  it("signs a banned account out", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { code: "P0001", message: "ACCOUNT_BANNED" },
    });
    await expect(getHomeSummary()).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("profile reads", () => {
  it("reads the caller's user_stats (zeros without a row, null on error)", async () => {
    mocks.maybeSingle.mockResolvedValueOnce({
      data: { words_learned: 12, stages_completed: 2 },
      error: null,
    });
    await expect(getProfileStats()).resolves.toEqual({ wordsLearned: 12, stagesCompleted: 2 });
    expect(mocks.from).toHaveBeenCalledWith("user_stats");
    expect(mocks.eqResult).toHaveBeenCalledWith("user_id", "u1");
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(getProfileStats()).resolves.toEqual({ wordsLearned: 0, stagesCompleted: 0 });
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { code: "x" } });
    await expect(getProfileStats()).resolves.toBeNull();
  });

  it("reads the caller's achievements", async () => {
    mocks.eqResult.mockReturnValueOnce({
      data: [{ achievement_code: "first-lesson", unlocked_at: "2026-11-01T12:00:00Z" }],
      error: null,
    });
    await expect(getMyAchievements()).resolves.toEqual([
      { code: "first-lesson", unlockedAt: "2026-11-01T12:00:00Z" },
    ]);
    expect(mocks.from).toHaveBeenCalledWith("user_achievements");
    mocks.eqResult.mockReturnValueOnce({ data: null, error: { code: "x" } });
    await expect(getMyAchievements()).resolves.toBeNull();
  });
});
