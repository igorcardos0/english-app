import { describe, expect, it } from "vitest";

import {
  DEFAULT_XP_SETTINGS,
  buildGameContent,
  codesToSlugs,
  completeGameSessionSchema,
  currentStage,
  isGameSlug,
  parseCompletionResult,
  parseDueReviews,
  parseGameTypes,
  parseStageContent,
  parseStudyPath,
  parseXpSettings,
  startGameSessionSchema,
} from "./normalize";

const U1 = "6afce7ce-d0ed-4f24-aae8-4674b7859ef4";
const U2 = "0b0509cb-cc21-4e63-bef8-67c37dc5fe9a";

const word = {
  id: U1,
  key: "bread",
  en: "bread",
  pt: "pão",
  part_of_speech: "noun",
  emoji: "1f35e",
  example_en: "I eat bread.",
  example_pt: "Eu como pão.",
  distractors_en: ["cake"],
  distractors_pt: ["bolo"],
  crossword_clue: "Baked food",
  position: 1,
};

describe("slugs", () => {
  it("converte códigos do banco (inclusive scramble) e descarta desconhecidos/duplicados", () => {
    expect(codesToSlugs(["scramble", "match_pairs", "nope", "scramble"])).toEqual([
      "word-scramble",
      "match-pairs",
    ]);
    expect(isGameSlug("memory")).toBe(true);
    expect(isGameSlug("scramble")).toBe(false);
  });
});

describe("parseStudyPath", () => {
  it("normaliza e ordena níveis e etapas; acha a etapa atual", () => {
    const levels = parseStudyPath([
      {
        id: "l2",
        code: "l2",
        position: 2,
        cefr: "A1",
        title: "Nível 2",
        description: null,
        stages: [],
      },
      {
        id: "l1",
        code: "l1",
        position: 1,
        cefr: "A1",
        title: "Nível 1",
        description: "Primeiros passos",
        stages: [
          {
            id: "s2",
            key: "l1-s02",
            position: 2,
            title: "Casa",
            unlocked: true,
            completed: false,
            games_completed: 1,
            game_types_completed: ["memory"],
            compatible_games: ["memory", "scramble"],
          },
          {
            id: "s1",
            key: "l1-s01",
            position: 1,
            title: "Comida",
            unlocked: true,
            completed: true,
            games_completed: 3,
            game_types_completed: ["memory", "hangman", "quick_quiz"],
            compatible_games: null,
          },
        ],
      },
    ]);
    expect(levels?.map((l) => l.id)).toEqual(["l1", "l2"]);
    expect(levels?.[0]?.stages.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(levels?.[0]?.stages[1]?.compatibleGames).toEqual(["memory", "word-scramble"]);
    expect(levels?.[0]?.stages[0]?.compatibleGames).toEqual([]);
    expect(levels?.[1]?.description).toBe("");
    expect(currentStage(levels ?? [])?.id).toBe("s2");
    expect(currentStage([])).toBeNull();
    expect(parseStudyPath(null)).toEqual([]);
    expect(parseStudyPath([{ id: 1 }])).toBeNull();
  });
});

describe("parseStageContent", () => {
  const json = {
    stage: { id: U1, key: "l1-s01", position: 1, title: "Comida" },
    level: { id: "l1", code: "l1", position: 1, cefr: "A1", title: "Nível 1" },
    unlocked: true,
    progress: {
      game_types_completed: ["scramble"],
      games_completed: 1,
      games_required: 3,
      completed: false,
    },
    words: [word, { ...word, id: U2, emoji: null, crossword_clue: null, distractors_en: null }],
    sentences: [
      { id: "x", key: "k", position: 1, en: "I eat.", pt: "Eu como.", target_word_id: null },
    ],
    game_types: [
      {
        code: "memory",
        name_pt: "Jogo da memória",
        min_items: 4,
        max_items: 10,
        uses_sentences: false,
        apt: 10,
        min_apt: 6,
        compatible: true,
      },
      {
        code: "ghost",
        name_pt: "?",
        min_items: 1,
        max_items: 1,
        uses_sentences: false,
        apt: 0,
        min_apt: 1,
        compatible: false,
      },
    ],
    compatible_games: ["memory", "scramble"],
    suggested_games: ["scramble", "memory", "match_pairs"],
    crossword: {
      rows: 7,
      cols: 6,
      entries: [
        { word_id: U1, number: 1, direction: "across", start_row: 0, start_col: 0, length: 5 },
      ],
    },
  };

  it("converte para camelCase, slugs e CrosswordLayout", () => {
    const d = parseStageContent(json);
    expect(d?.progress).toEqual({
      gameTypesCompleted: ["word-scramble"],
      gamesCompleted: 1,
      gamesRequired: 3,
      completed: false,
    });
    expect(d?.words[0]).toMatchObject({
      id: U1,
      partOfSpeech: "noun",
      crosswordClue: "Baked food",
    });
    expect(d?.words[1]).toMatchObject({ emoji: null, crosswordClue: "", distractorsEn: [] });
    expect(d?.sentences[0]).toEqual({ id: "x", en: "I eat.", pt: "Eu como.", targetWordId: null });
    expect(d?.gameTypes.map((g) => g.slug)).toEqual(["memory"]);
    expect(d?.suggestedGames).toEqual(["word-scramble", "memory", "match-pairs"]);
    expect(d?.crossword?.entries[0]).toEqual({
      wordId: U1,
      number: 1,
      direction: "across",
      row: 0,
      col: 0,
      length: 5,
    });
  });

  it("aceita campos ausentes e recusa JSON inválido", () => {
    const d = parseStageContent({
      ...json,
      words: null,
      sentences: null,
      game_types: null,
      crossword: null,
      progress: { ...json.progress, games_required: null },
    });
    expect(d?.words).toEqual([]);
    expect(d?.crossword).toBeNull();
    expect(d?.progress.gamesRequired).toBe(3);
    expect(parseStageContent({ stage: 1 })).toBeNull();
  });
});

describe("parseDueReviews", () => {
  it("usa word_id como id e guarda caixa/data", () => {
    const rows = parseDueReviews([
      { ...word, id: undefined, word_id: U2, box: 2, next_review_date: "2026-11-01" },
    ]);
    expect(rows?.[0]).toMatchObject({ id: U2, en: "bread", box: 2, nextReviewDate: "2026-11-01" });
    expect(parseDueReviews(null)).toEqual([]);
    expect(parseDueReviews([{ en: 1 }])).toBeNull();
  });
});

describe("parseGameTypes e parseXpSettings", () => {
  it("game_types com slug e números", () => {
    const types = parseGameTypes([
      {
        code: "scramble",
        name_pt: "Palavra embaralhada",
        min_items: 4,
        max_items: 10,
        review_min_items: null,
        min_seconds: 10,
        min_seconds_per_item: "1.50",
        uses_sentences: false,
        review_allowed: false,
      },
      {
        code: "zzz",
        name_pt: "?",
        min_items: 1,
        max_items: 1,
        min_seconds: 1,
        min_seconds_per_item: 1,
        uses_sentences: false,
        review_allowed: false,
      },
    ]);
    expect(types).toEqual([
      {
        slug: "word-scramble",
        code: "scramble",
        name: "Palavra embaralhada",
        minItems: 4,
        maxItems: 10,
        reviewMinItems: null,
        minSeconds: 10,
        minSecondsPerItem: 1.5,
        usesSentences: false,
        reviewAllowed: false,
      },
    ]);
    expect(parseGameTypes(null)).toEqual([]);
    expect(parseGameTypes([{ code: 1 }])).toBeNull();
  });

  it("settings com padrão em caso de falha", () => {
    expect(
      parseXpSettings({
        xp_game_base: 12,
        xp_per_correct: 2,
        xp_game_cap: 30,
        xp_perfect_bonus: 4,
        xp_daily_cap: 900,
      }),
    ).toEqual({ gameBase: 12, perCorrect: 2, gameCap: 30, perfectBonus: 4, dailyCap: 900 });
    expect(parseXpSettings(null)).toBe(DEFAULT_XP_SETTINGS);
  });
});

describe("buildGameContent", () => {
  const words =
    parseStageContent({
      stage: { id: U1, key: "k", position: 1, title: "t" },
      level: { id: "l", code: "l", position: 1, cefr: "A1", title: "t" },
      unlocked: true,
      progress: { game_types_completed: [], games_completed: 0, completed: false },
      words: [word, { ...word, id: U2 }],
      sentences: [{ id: "s", en: "a b c", pt: "a b c" }],
      compatible_games: [],
      suggested_games: [],
    })?.words ?? [];

  it("etapa: piso min_items, teto = min(max_items, material)", () => {
    const c = buildGameContent({
      mode: "stage",
      stageId: U1,
      words,
      sentences: [{ id: "s", en: "a", pt: "a", targetWordId: null }],
      gameType: { minItems: 4, maxItems: 10, reviewMinItems: null, usesSentences: false },
    });
    expect(c).toMatchObject({ mode: "stage", stageId: U1, minItems: 4, maxItems: 2 });
    const s = buildGameContent({
      mode: "free",
      stageId: U1,
      words,
      sentences: [{ id: "s", en: "a", pt: "a", targetWordId: null }],
      gameType: { minItems: 3, maxItems: 5, reviewMinItems: null, usesSentences: true },
    });
    expect(s.maxItems).toBe(1);
  });

  it("revisão: stageId nulo, sem frases/cruzadas, piso review_min_items", () => {
    const c = buildGameContent({
      mode: "review",
      stageId: U1,
      words,
      sentences: [{ id: "s", en: "a", pt: "a", targetWordId: null }],
      crossword: { rows: 1, cols: 1, entries: [] },
      gameType: { minItems: 5, maxItems: 20, reviewMinItems: 1, usesSentences: false },
    });
    expect(c).toMatchObject({
      stageId: null,
      sentences: [],
      crossword: null,
      minItems: 1,
      maxItems: 2,
    });
    expect(
      buildGameContent({
        mode: "review",
        stageId: null,
        words,
        gameType: { minItems: 5, maxItems: 20, reviewMinItems: null, usesSentences: false },
      }).minItems,
    ).toBe(5);
  });
});

describe("parseCompletionResult", () => {
  const completed = {
    status: "completed",
    xp_awarded: 21,
    xp_today: 21,
    daily_cap_reached: false,
    xp_total: 21,
    level: 1,
    level_up: false,
    streak: { current: 1, longest: 1, freezes: 0, extended: true, freezes_used: 0 },
    daily_goal: { minutes_today: 0, goal_minutes: 10, reached: false },
    stage: {
      stage_id: U1,
      games_completed: 1,
      game_types_completed: ["memory"],
      completed: false,
      just_completed: false,
      next_stage_id: null,
    },
    words_learned: 0,
    new_achievements: [{ code: "perfect-round", title_pt: "Partida perfeita" }],
  };

  it("completed/failed em camelCase", () => {
    const r = parseCompletionResult(completed);
    expect(r).toMatchObject({
      status: "completed",
      xpAwarded: 21,
      streak: { extended: true, freezesUsed: 0 },
      stage: { stageId: U1, gameTypesCompleted: ["memory"], nextStageId: null },
      newAchievements: [{ code: "perfect-round", title: "Partida perfeita" }],
    });
    const f = parseCompletionResult({
      ...completed,
      status: "failed",
      stage: null,
      new_achievements: null,
    });
    expect(f).toMatchObject({ status: "failed", stage: null, newAchievements: [] });
  });

  it("rejected com mensagem traduzida; inesperado → null", () => {
    expect(
      parseCompletionResult({ status: "rejected", reason: "TOO_FAST", xp_awarded: 0 }),
    ).toEqual({
      status: "rejected",
      reason: "TOO_FAST",
      message: "Rápido demais! Jogue com calma para ganhar XP.",
    });
    expect(parseCompletionResult({ status: "rejected" })).toMatchObject({ reason: "" });
    expect(parseCompletionResult({ status: "weird" })).toBeNull();
  });
});

describe("schemas das Server Actions", () => {
  it("start: revisão sem etapa; demais com etapa", () => {
    expect(
      startGameSessionSchema.safeParse({ stageId: null, gameCode: "quick_quiz", mode: "review" })
        .success,
    ).toBe(true);
    expect(
      startGameSessionSchema.safeParse({ stageId: U1, gameCode: "quick_quiz", mode: "review" })
        .success,
    ).toBe(false);
    expect(
      startGameSessionSchema.safeParse({ stageId: null, gameCode: "memory", mode: "stage" })
        .success,
    ).toBe(false);
    expect(
      startGameSessionSchema.safeParse({ stageId: U1, gameCode: "Memory!", mode: "stage" }).success,
    ).toBe(false);
    expect(
      startGameSessionSchema.safeParse({ stageId: "x", gameCode: "memory", mode: "free" }).success,
    ).toBe(false);
  });

  it("complete: faixas, uuids e chaves exatas", () => {
    const ok = {
      sessionId: U1,
      items: 6,
      correct: 6,
      wrong: 0,
      wordResults: [{ wordId: U2, correct: true }],
    };
    expect(completeGameSessionSchema.safeParse(ok).success).toBe(true);
    expect(completeGameSessionSchema.safeParse({ ...ok, correct: 7 }).success).toBe(false);
    expect(completeGameSessionSchema.safeParse({ ...ok, wrong: 6 }).success).toBe(false);
    expect(completeGameSessionSchema.safeParse({ ...ok, items: 1.5 }).success).toBe(false);
    expect(
      completeGameSessionSchema.safeParse({
        ...ok,
        wordResults: [{ wordId: U2, correct: true, nearMiss: true }],
      }).success,
    ).toBe(false);
    expect(
      completeGameSessionSchema.safeParse({
        ...ok,
        wordResults: Array.from({ length: 51 }, () => ({ wordId: U2, correct: true })),
      }).success,
    ).toBe(false);
  });
});
