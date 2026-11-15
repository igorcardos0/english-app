import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSupabaseFake, findQueries, opsOf, p0001 } from "@/lib/testing/supabase-fake";

import { DEFAULT_XP_SETTINGS } from "./normalize";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  handleAccountBanned: vi.fn(async () => {
    throw new Error("NEXT_REDIRECT:/conta-bloqueada");
  }),
  createClient: vi.fn(),
}));

vi.mock("@/lib/auth/dal", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("@/lib/auth/banned", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/banned")>("@/lib/auth/banned");
  return {
    isAccountBanned: actual.isAccountBanned,
    handleAccountBanned: mocks.handleAccountBanned,
  };
});
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const q = await import("./queries");

const ME = "11111111-1111-4111-8111-111111111111";
const STAGE = "6afce7ce-d0ed-4f24-aae8-4674b7859ef4";

const STAGE_JSON = {
  stage: { id: STAGE, key: "l1-s01", position: 2, title: "Comida" },
  level: { id: "l1", code: "l1", position: 1, cefr: "A1", title: "Nível 1" },
  unlocked: true,
  progress: { game_types_completed: [], games_completed: 0, games_required: 3, completed: false },
  words: [],
  sentences: [],
  game_types: [],
  compatible_games: ["memory"],
  suggested_games: ["memory"],
  crossword: null,
};

function dueRow(i: number) {
  return {
    word_id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    key: `w${i}`,
    en: `word${i}`,
    pt: `palavra${i}`,
    part_of_speech: "noun",
    emoji: null,
    example_en: "x",
    example_pt: "x",
    distractors_en: [],
    distractors_pt: [],
    crossword_clue: null,
    box: 1,
    next_review_date: "2026-11-01",
  };
}

beforeEach(() => {
  fake.reset();
  mocks.getSessionUser.mockReset().mockResolvedValue({ id: ME, email: null, aal: "aal1" });
  mocks.handleAccountBanned.mockClear();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
});

describe("getStudyPath", () => {
  it("returns the normalized path", async () => {
    fake.onRpc(() => ({ data: null }));
    await expect(q.getStudyPath()).resolves.toEqual({ ok: true, levels: [] });
    expect(fake.rpcCalls).toEqual([{ name: "get_study_path", args: undefined }]);
  });

  it("translates errors, rejects an unexpected payload and redirects a banned account", async () => {
    fake.onRpc(() => ({ error: p0001("AUTH_REQUIRED") }));
    await expect(q.getStudyPath()).resolves.toEqual({
      ok: false,
      message: "Entre na sua conta para continuar.",
    });
    fake.onRpc(() => ({ data: [{ id: 1 }] }));
    await expect(q.getStudyPath()).resolves.toEqual({
      ok: false,
      message: "Não deu para carregar. Tente de novo.",
    });
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(q.getStudyPath()).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("getStageContent", () => {
  it("refuses a malformed id without calling the database", async () => {
    await expect(q.getStageContent("1 or 1=1")).resolves.toEqual({
      ok: false,
      code: "STAGE_NOT_AVAILABLE",
      message: "Esta etapa não está disponível.",
    });
    expect(fake.rpcCalls).toHaveLength(0);
  });

  it("loads and normalizes the stage", async () => {
    fake.onRpc(() => ({ data: STAGE_JSON }));
    const result = await q.getStageContent(STAGE);
    expect(result).toMatchObject({
      ok: true,
      stage: { stage: { id: STAGE, position: 2 }, compatibleGames: ["memory"] },
    });
    expect(fake.rpcCalls).toEqual([{ name: "get_stage_content", args: { p_stage_id: STAGE } }]);
  });

  it("separates STAGE_NOT_AVAILABLE from other errors", async () => {
    fake.onRpc(() => ({ error: p0001("STAGE_NOT_AVAILABLE") }));
    await expect(q.getStageContent(STAGE)).resolves.toEqual({
      ok: false,
      code: "STAGE_NOT_AVAILABLE",
      message: "Esta etapa não está disponível.",
    });
    fake.onRpc(() => ({ error: { code: "PGRST301", message: "JWT expired" } }));
    await expect(q.getStageContent(STAGE)).resolves.toEqual({
      ok: false,
      code: "ERROR",
      message: "Sua sessão expirou. Entre de novo para continuar.",
    });
    fake.onRpc(() => ({ data: { stage: 1 } }));
    await expect(q.getStageContent(STAGE)).resolves.toMatchObject({ ok: false, code: "ERROR" });
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(q.getStageContent(STAGE)).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("getDueReviews (1..50)", () => {
  it.each([
    [0, 1],
    [-3, 1],
    [7.9, 7],
    [50, 50],
    [999, 50],
  ])("clamps %d to p_limit %d", async (limit, expected) => {
    fake.onRpc(() => ({ data: [] }));
    await q.getDueReviews(limit);
    expect(fake.rpcCalls).toEqual([{ name: "due_reviews", args: { p_limit: expected } }]);
  });

  it("maps rows and handles errors", async () => {
    fake.onRpc(() => ({ data: [dueRow(1)] }));
    await expect(q.getDueReviews(10)).resolves.toMatchObject({
      ok: true,
      words: [{ en: "word1", box: 1 }],
    });
    fake.onRpc(() => ({ data: [{ en: 1 }] }));
    await expect(q.getDueReviews(10)).resolves.toMatchObject({ ok: false });
    fake.onRpc(() => ({ error: p0001("INVALID_ARGUMENT") }));
    await expect(q.getDueReviews(10)).resolves.toEqual({
      ok: false,
      message: "Algo deu errado com o pedido. Tente de novo.",
    });
    fake.onRpc(() => ({ error: p0001("ACCOUNT_BANNED") }));
    await expect(q.getDueReviews(10)).rejects.toThrow("NEXT_REDIRECT:/conta-bloqueada");
  });
});

describe("game types and XP settings", () => {
  const scramble = {
    code: "scramble",
    name_pt: "Palavra embaralhada",
    min_items: 4,
    max_items: 10,
    review_min_items: null,
    min_seconds: 10,
    min_seconds_per_item: 1,
    uses_sentences: false,
    review_allowed: false,
  };

  it("reads active games ordered and finds one by slug", async () => {
    fake.onQuery(() => ({ data: [scramble] }));
    await expect(q.getGameType("word-scramble")).resolves.toMatchObject({
      slug: "word-scramble",
      code: "scramble",
    });
    await expect(q.getGameType("memory")).resolves.toBeNull();
    expect(opsOf(findQueries(fake, "game_types")[0])).toEqual(
      expect.arrayContaining(["eq(active,true)", "order(sort_order)"]),
    );
    fake.onQuery(() => ({ error: { code: "XX000", message: "x" } }));
    await expect(q.getGameTypes()).resolves.toBeNull();
    await expect(q.getGameType("word-scramble")).resolves.toBeNull();
  });

  it("falls back to the DB defaults when settings cannot be read", async () => {
    fake.onQuery(() => ({ data: null }));
    await expect(q.getXpSettings()).resolves.toEqual(DEFAULT_XP_SETTINGS);
    fake.onQuery(() => ({ error: { code: "42501", message: "x" } }));
    await expect(q.getXpSettings()).resolves.toEqual(DEFAULT_XP_SETTINGS);
    fake.onQuery(() => ({
      data: {
        xp_game_base: 12,
        xp_per_correct: 2,
        xp_game_cap: 30,
        xp_perfect_bonus: 6,
        xp_daily_cap: 500,
      },
    }));
    await expect(q.getXpSettings()).resolves.toEqual({
      gameBase: 12,
      perCorrect: 2,
      gameCap: 30,
      perfectBonus: 6,
      dailyCap: 500,
    });
  });
});

describe("appToday (gamificacao.md §2: day in America/Sao_Paulo)", () => {
  it("uses Brasília's calendar day, not UTC", () => {
    expect(q.appToday(new Date("2026-11-02T02:59:59Z"))).toBe("2026-11-01");
    expect(q.appToday(new Date("2026-11-02T03:00:00Z"))).toBe("2026-11-02");
    expect(q.isUuid(STAGE)).toBe(true);
    expect(q.isUuid("x")).toBe(false);
  });
});

describe("getReviewOverview", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-02T01:00:00Z")); // 01/11 22:00 em Brasília
    return () => vi.useRealTimers();
  });

  it("counts due words and the next future review day (my rows only, after today in Brasília)", async () => {
    fake.onRpc(() => ({ data: [dueRow(1), dueRow(2)] }));
    fake.onQuery(() => ({
      data: [
        { next_review_date: "2026-11-03" },
        { next_review_date: "2026-11-03" },
        { next_review_date: "2026-11-05" },
      ],
    }));
    await expect(q.getReviewOverview()).resolves.toEqual({
      ok: true,
      overview: { dueCount: 2, hasStudied: true, next: { date: "2026-11-03", count: 2 } },
    });
    expect(opsOf(findQueries(fake, "word_progress")[0])).toEqual([
      "select(next_review_date)",
      `eq(user_id,${ME})`,
      "gt(next_review_date,2026-11-01)",
      "order(next_review_date)",
      "limit(50)",
    ]);
    expect(fake.rpcCalls[0]?.args).toEqual({ p_limit: 50 });
  });

  it("reports a student who never studied", async () => {
    fake.onRpc(() => ({ data: [] }));
    fake.onQuery(() => ({ data: [] }));
    await expect(q.getReviewOverview()).resolves.toEqual({
      ok: true,
      overview: { dueCount: 0, hasStudied: false, next: null },
    });
  });

  it("fails without a session, when due_reviews fails, or when word_progress fails", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    await expect(q.getReviewOverview()).resolves.toMatchObject({ ok: false });
    expect(fake.rpcCalls).toHaveLength(0);

    mocks.getSessionUser.mockResolvedValue({ id: ME, email: null, aal: "aal1" });
    fake.onRpc(() => ({ error: p0001("INVALID_ARGUMENT") }));
    await expect(q.getReviewOverview()).resolves.toMatchObject({ ok: false });

    fake.onRpc(() => ({ data: [] }));
    fake.onQuery(() => ({ error: { code: "42501", message: "x" } }));
    await expect(q.getReviewOverview()).resolves.toEqual({
      ok: false,
      message: "Você não tem permissão para isso.",
    });
  });
});

describe("getStageResultRebuild", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-01T15:00:00Z"));
    return () => vi.useRealTimers();
  });

  it("sums my completed stage-mode games of this stage, streak and today's goal", async () => {
    fake.onQuery((query) => {
      switch (query.table) {
        case "game_sessions":
          return {
            data: [
              { xp_awarded: 25, perfect: true },
              { xp_awarded: null, perfect: false },
              { xp_awarded: 15, perfect: true },
            ],
          };
        case "streaks":
          return { data: { current: 4 } };
        case "daily_stats":
          return { data: { active_seconds: 659 } };
        case "profiles":
          return { data: { daily_goal_minutes: 10 } };
        default:
          return undefined;
      }
    });
    await expect(q.getStageResultRebuild(STAGE)).resolves.toEqual({
      xp: 40,
      perfectGames: 2,
      streakDays: 4,
      goal: { minutesToday: 10, goalMinutes: 10, reached: true },
    });
    expect(opsOf(findQueries(fake, "game_sessions")[0])).toEqual([
      "select(xp_awarded, perfect)",
      `eq(user_id,${ME})`,
      `eq(stage_id,${STAGE})`,
      "eq(mode,stage)",
      "eq(status,completed)",
    ]);
    expect(opsOf(findQueries(fake, "daily_stats")[0])).toContain("eq(day,2026-11-01)");
  });

  it("returns defaults without rows, no goal without a profile, and null on errors", async () => {
    fake.onQuery(() => ({ data: null }));
    await expect(q.getStageResultRebuild(STAGE)).resolves.toEqual({
      xp: 0,
      perfectGames: 0,
      streakDays: 0,
      goal: null,
    });
    fake.onQuery((query) =>
      query.table === "game_sessions" ? { error: { code: "XX000", message: "x" } } : { data: null },
    );
    await expect(q.getStageResultRebuild(STAGE)).resolves.toBeNull();
    await expect(q.getStageResultRebuild("not-a-uuid")).resolves.toBeNull();
    mocks.getSessionUser.mockResolvedValue(null);
    await expect(q.getStageResultRebuild(STAGE)).resolves.toBeNull();
  });

  it("does not reach the goal one second short", async () => {
    fake.onQuery((query) => {
      if (query.table === "daily_stats") return { data: { active_seconds: 599 } };
      if (query.table === "profiles") return { data: { daily_goal_minutes: 10 } };
      return { data: [] };
    });
    await expect(q.getStageResultRebuild(STAGE)).resolves.toMatchObject({
      goal: { minutesToday: 9, goalMinutes: 10, reached: false },
    });
  });
});
