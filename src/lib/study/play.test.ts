import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GameTypeInfo } from "./types";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getStageContent: vi.fn(),
  getGameType: vi.fn(),
  getXpSettings: vi.fn(),
  getDueReviews: vi.fn(),
}));

vi.mock("./queries", () => ({
  getStageContent: mocks.getStageContent,
  getGameType: mocks.getGameType,
  getXpSettings: mocks.getXpSettings,
  getDueReviews: mocks.getDueReviews,
  isUuid: (value: unknown) =>
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value),
}));

const play = await import("./play");

const STAGE = "6afce7ce-d0ed-4f24-aae8-4674b7859ef4";
const XP = { gameBase: 10, perCorrect: 1, gameCap: 20, perfectBonus: 5, dailyCap: 600 };

function word(i: number) {
  return {
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    key: `w${i}`,
    en: `word${i}`,
    pt: `palavra${i}`,
    partOfSpeech: "noun",
    emoji: null,
    exampleEn: "x",
    examplePt: "x",
    distractorsEn: [],
    distractorsPt: [],
    crosswordClue: "",
  };
}

function gameType(overrides: Partial<GameTypeInfo> = {}): GameTypeInfo {
  return {
    slug: "memory",
    code: "memory",
    name: "Jogo da memória",
    minItems: 4,
    maxItems: 10,
    reviewMinItems: null,
    minSeconds: 20,
    minSecondsPerItem: 2,
    usesSentences: false,
    reviewAllowed: false,
    ...overrides,
  };
}

function stage(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    stage: {
      stage: { id: STAGE, key: "s03", position: 3, title: "Casa" },
      level: { id: "l2", code: "A1-2", position: 2, cefr: "A1", title: "Nível 2" },
      unlocked: true,
      progress: {
        gameTypesCompleted: ["hangman"],
        gamesCompleted: 1,
        gamesRequired: 3,
        completed: false,
      },
      words: Array.from({ length: 6 }, (_, i) => word(i + 1)),
      sentences: [{ id: "s1", en: "I eat.", pt: "Eu como.", targetWordId: null }],
      crossword: null,
      gameTypes: [],
      compatibleGames: ["memory", "hangman", "crossword"],
      suggestedGames: ["memory", "hangman", "quick-quiz"],
      ...overrides,
    },
  };
}

beforeEach(() => {
  mocks.getStageContent.mockReset().mockResolvedValue(stage());
  mocks.getGameType.mockReset().mockResolvedValue(gameType());
  mocks.getXpSettings.mockReset().mockResolvedValue(XP);
  mocks.getDueReviews.mockReset().mockResolvedValue({ ok: true, words: [] });
});

describe("loadStagePlay", () => {
  it("builds the GamePlayer props for a suggested game of an unlocked stage", async () => {
    const result = await play.loadStagePlay(STAGE, "memory", "stage");
    if (!result.ok) throw new Error("expected props");
    expect(result.props).toMatchObject({
      slug: "memory",
      gameName: "Jogo da memória",
      gameCode: "memory",
      timing: { minSeconds: 20, minSecondsPerItem: 2 },
      xpSettings: XP,
      insufficientHref: `/estudar/etapa/${STAGE}`,
      ctx: {
        mode: "stage",
        stageId: STAGE,
        stageLabel: "Nível 2 · Etapa 3",
        completedBefore: ["hangman"],
        stageCompletedBefore: false,
      },
    });
    expect(result.props.content).toMatchObject({
      mode: "stage",
      stageId: STAGE,
      minItems: 4,
      maxItems: 6,
    });
    expect(result.props.ctx).toMatchObject({
      suggested: [
        { slug: "memory", name: "Jogo da memória" },
        { slug: "hangman", name: "Forca" },
        { slug: "quick-quiz", name: "Quiz relâmpago" },
      ],
    });
    expect(mocks.getStageContent).toHaveBeenCalledWith(STAGE);
  });

  it("free mode accepts any compatible game, even if not suggested", async () => {
    mocks.getGameType.mockResolvedValue(
      gameType({ slug: "crossword", code: "crossword", name: "Palavras cruzadas" }),
    );
    const result = await play.loadStagePlay(STAGE, "crossword", "free");
    if (!result.ok) throw new Error("expected props");
    expect(result.props.ctx).toEqual({
      mode: "free",
      stageId: STAGE,
      stageLabel: "Nível 2 · Etapa 3",
    });
    expect(result.props.insufficientHref).toBe("/jogos/crossword");
  });

  it("stage mode refuses a compatible but not suggested game; free mode refuses an incompatible one", async () => {
    await expect(play.loadStagePlay(STAGE, "crossword", "stage")).resolves.toEqual({
      ok: false,
      redirectTo: `/estudar/etapa/${STAGE}`,
    });
    await expect(play.loadStagePlay(STAGE, "quick-quiz", "free")).resolves.toEqual({
      ok: false,
      redirectTo: "/jogos/quick-quiz",
    });
  });

  it("refuses a locked stage (STAGE_LOCKED is decided before the server)", async () => {
    mocks.getStageContent.mockResolvedValue(stage({ unlocked: false }));
    await expect(play.loadStagePlay(STAGE, "memory", "stage")).resolves.toEqual({
      ok: false,
      redirectTo: `/estudar/etapa/${STAGE}`,
    });
  });

  it("goes back when the stage or the game type is unavailable", async () => {
    mocks.getStageContent.mockResolvedValue({
      ok: false,
      code: "STAGE_NOT_AVAILABLE",
      message: "x",
    });
    await expect(play.loadStagePlay(STAGE, "memory", "stage")).resolves.toMatchObject({
      ok: false,
    });
    mocks.getStageContent.mockResolvedValue(stage());
    mocks.getGameType.mockResolvedValue(null);
    await expect(play.loadStagePlay(STAGE, "memory", "free")).resolves.toEqual({
      ok: false,
      redirectTo: "/jogos/memory",
    });
  });

  it("validates the slug and the stage id before any read", async () => {
    await expect(play.loadStagePlay(STAGE, "doom", "stage")).resolves.toEqual({
      ok: false,
      redirectTo: `/estudar/etapa/${STAGE}`,
    });
    await expect(play.loadStagePlay("x", "memory", "stage")).resolves.toEqual({
      ok: false,
      redirectTo: "/estudar",
    });
    await expect(play.loadStagePlay("x", "memory", "free")).resolves.toEqual({
      ok: false,
      redirectTo: "/jogos",
    });
    expect(mocks.getStageContent).not.toHaveBeenCalled();
  });
});

describe("loadReviewPlay (RF-07: quick-quiz or match-pairs)", () => {
  const quiz = gameType({
    slug: "quick-quiz",
    code: "quick_quiz",
    name: "Quiz relâmpago",
    reviewAllowed: true,
    reviewMinItems: 3,
  });

  it("uses at most 10 due words, review mode, no stage", async () => {
    mocks.getDueReviews.mockResolvedValue({
      ok: true,
      words: Array.from({ length: 14 }, (_, i) => word(i)),
    });
    mocks.getGameType.mockResolvedValue(quiz);
    const result = await play.loadReviewPlay("quick-quiz");
    if (!result.ok) throw new Error("expected props");
    expect(result.props.content).toMatchObject({
      mode: "review",
      stageId: null,
      minItems: 3,
      maxItems: 10,
      crossword: null,
    });
    expect(result.props.content.words).toHaveLength(10);
    expect(result.props.ctx).toEqual({ mode: "review", dueCount: 14 });
    expect(mocks.getDueReviews).toHaveBeenCalledWith(50);
  });

  it("needs at least 4 due words for match-pairs", async () => {
    mocks.getGameType.mockResolvedValue(
      gameType({ slug: "match-pairs", code: "match_pairs", reviewAllowed: true }),
    );
    mocks.getDueReviews.mockResolvedValue({ ok: true, words: [word(1), word(2), word(3)] });
    await expect(play.loadReviewPlay("match-pairs")).resolves.toEqual({
      ok: false,
      redirectTo: "/revisao",
    });
    mocks.getDueReviews.mockResolvedValue({
      ok: true,
      words: [word(1), word(2), word(3), word(4)],
    });
    await expect(play.loadReviewPlay("match-pairs")).resolves.toMatchObject({ ok: true });
  });

  it("goes back to /revisao for other games, nothing due, a failed read or a game without review", async () => {
    await expect(play.loadReviewPlay("memory")).resolves.toEqual({
      ok: false,
      redirectTo: "/revisao",
    });
    await expect(play.loadReviewPlay(undefined)).resolves.toEqual({
      ok: false,
      redirectTo: "/revisao",
    });
    mocks.getGameType.mockResolvedValue(quiz);
    await expect(play.loadReviewPlay("quick-quiz")).resolves.toEqual({
      ok: false,
      redirectTo: "/revisao",
    });
    mocks.getDueReviews.mockResolvedValue({ ok: false, message: "x" });
    await expect(play.loadReviewPlay("quick-quiz")).resolves.toEqual({
      ok: false,
      redirectTo: "/revisao",
    });
    mocks.getDueReviews.mockResolvedValue({ ok: true, words: [word(1)] });
    mocks.getGameType.mockResolvedValue({ ...quiz, reviewAllowed: false });
    await expect(play.loadReviewPlay("quick-quiz")).resolves.toEqual({
      ok: false,
      redirectTo: "/revisao",
    });
  });

  it("isReviewGame and stageLabel", () => {
    expect(play.isReviewGame("quick-quiz")).toBe(true);
    expect(play.isReviewGame("memory")).toBe(false);
    expect(play.stageLabel(1, 12)).toBe("Nível 1 · Etapa 12");
  });
});
