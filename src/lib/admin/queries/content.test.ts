import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSupabaseFake,
  findQueries,
  hasOp,
  opValue,
  opsOf,
  type FakeQuery,
} from "@/lib/testing/supabase-fake";

vi.mock("server-only", () => ({}));

const fake = createSupabaseFake();
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

const content = await import("./content");

const LEVEL = "aaaaaaaa-0000-4000-8000-000000000001";
const STAGE = "bbbbbbbb-0000-4000-8000-000000000002";
const W1 = "cccccccc-0000-4000-8000-000000000003";
const W2 = "cccccccc-0000-4000-8000-000000000004";
const W3 = "cccccccc-0000-4000-8000-000000000005";
const S1 = "dddddddd-0000-4000-8000-000000000006";

const DB_ERROR = { code: "XX000", message: "boom" };

beforeEach(() => {
  fake.reset();
  mocks.createClient.mockReset().mockImplementation(async () => fake.client);
});

describe("listLevels / listStages", () => {
  it("lists levels by position", async () => {
    const levels = [
      {
        id: LEVEL,
        code: "A1-1",
        position: 1,
        cefr: "A1",
        title: "Primeiros passos",
        published: true,
      },
    ];
    fake.onQuery(() => ({ data: levels }));
    await expect(content.listLevels()).resolves.toEqual(levels);
    expect(opsOf(fake.queries[0])).toEqual([
      "select(id, code, position, cefr, title, published)",
      "order(position)",
    ]);
  });

  it("maps stages of one level", async () => {
    fake.onQuery(() => ({
      data: [
        {
          id: STAGE,
          key: "a1-1-s01",
          position: 1,
          title: "Casa",
          published: false,
          level_id: LEVEL,
        },
      ],
    }));
    await expect(content.listStages(LEVEL)).resolves.toEqual([
      { id: STAGE, key: "a1-1-s01", position: 1, title: "Casa", published: false, levelId: LEVEL },
    ]);
    expect(opsOf(fake.queries[0])).toContain(`eq(level_id,${LEVEL})`);
  });

  it("returns null on error and [] without rows", async () => {
    fake.onQuery(() => ({ error: DB_ERROR }));
    await expect(content.listLevels()).resolves.toBeNull();
    await expect(content.listStages(LEVEL)).resolves.toBeNull();
    fake.onQuery(() => ({ data: null }));
    await expect(content.listLevels()).resolves.toEqual([]);
    await expect(content.listStages(LEVEL)).resolves.toEqual([]);
  });
});

describe("getStageContent", () => {
  function word(id: string, en: string) {
    return { id, en, pt: `${en}-pt`, part_of_speech: "noun", emoji: null, published: true };
  }

  it("keeps the stage order of the words and counts open reports per word", async () => {
    fake.onQuery((query: FakeQuery) => {
      switch (query.table) {
        case "stages":
          return {
            data: {
              id: STAGE,
              key: "s01",
              position: 2,
              title: "Casa",
              published: true,
              level_id: LEVEL,
            },
          };
        case "levels":
          return {
            data: {
              id: LEVEL,
              code: "A1-1",
              position: 1,
              cefr: "A1",
              title: "Nível 1",
              published: true,
            },
          };
        case "stage_words":
          // W3 sumiu da tabela words (removida): não aparece.
          return {
            data: [
              { word_id: W2, position: 1 },
              { word_id: W1, position: 2 },
              { word_id: W3, position: 3 },
            ],
          };
        case "sentences":
          return {
            data: [
              { id: S1, position: 1, en: "I eat bread.", pt: "Eu como pão.", published: true },
            ],
          };
        case "words":
          return { data: [word(W1, "bread"), word(W2, "house")] };
        case "content_reports":
          return { data: [{ word_id: W1 }, { word_id: W1 }, { word_id: null }] };
        default:
          return undefined;
      }
    });
    const result = await content.getStageContent(STAGE);
    if (!result || result === "error") throw new Error("expected content");
    expect(result.stage).toEqual({
      id: STAGE,
      key: "s01",
      position: 2,
      title: "Casa",
      published: true,
      levelId: LEVEL,
    });
    expect(result.level?.code).toBe("A1-1");
    expect(result.words.map((w) => [w.en, w.openReports])).toEqual([
      ["house", 0],
      ["bread", 2],
    ]);
    expect(result.words[0]).toEqual({
      id: W2,
      en: "house",
      pt: "house-pt",
      partOfSpeech: "noun",
      emoji: null,
      published: true,
      openReports: 0,
    });
    expect(result.sentences).toHaveLength(1);
    const [reports] = findQueries(fake, "content_reports");
    expect(opsOf(reports)).toEqual([
      "select(word_id)",
      "eq(status,open)",
      `in(word_id,${JSON.stringify([W2, W1, W3])})`,
    ]);
  });

  it("skips the word lookups for a stage without words", async () => {
    fake.onQuery((query) => {
      if (query.table === "stages") {
        return {
          data: {
            id: STAGE,
            key: "s01",
            position: 1,
            title: "Casa",
            published: false,
            level_id: LEVEL,
          },
        };
      }
      return { data: null };
    });
    const result = await content.getStageContent(STAGE);
    expect(result).toMatchObject({ level: null, words: [], sentences: [] });
    expect(findQueries(fake, "words")).toHaveLength(0);
    expect(findQueries(fake, "content_reports")).toHaveLength(0);
  });

  it("returns null for an unknown stage and 'error' on failure", async () => {
    fake.onQuery(() => ({ data: null }));
    await expect(content.getStageContent(STAGE)).resolves.toBeNull();
    fake.onQuery(() => ({ error: DB_ERROR }));
    await expect(content.getStageContent(STAGE)).resolves.toBe("error");
  });
});

describe("getWord", () => {
  const row = {
    id: W1,
    key: "bread",
    en: "bread",
    pt: "pão",
    part_of_speech: "noun",
    emoji: "1f35e",
    example_en: "I eat bread.",
    example_pt: "Eu como pão.",
    distractors_en: ["cake", "milk", "rice"],
    distractors_pt: ["bolo", "leite", "arroz"],
    crossword_clue: "Baked food",
    published: true,
  };

  it("maps the word with its stages and groups open reports by reason", async () => {
    fake.onQuery((query) => {
      if (query.table === "words") return { data: row };
      if (query.table === "stage_words") return { data: [{ stage_id: STAGE }] };
      if (query.table === "stages") return { data: [{ id: STAGE, title: "Casa", position: 1 }] };
      if (query.table === "content_reports") {
        return {
          data: [
            { reason: "wrong_translation", details: "é pães" },
            { reason: "wrong_translation", details: "outro" },
            { reason: "typo", details: null },
          ],
        };
      }
      return undefined;
    });
    await expect(content.getWord(W1)).resolves.toEqual({
      id: W1,
      key: "bread",
      en: "bread",
      pt: "pão",
      partOfSpeech: "noun",
      emoji: "1f35e",
      exampleEn: "I eat bread.",
      examplePt: "Eu como pão.",
      distractorsEn: ["cake", "milk", "rice"],
      distractorsPt: ["bolo", "leite", "arroz"],
      crosswordClue: "Baked food",
      published: true,
      stages: [{ id: STAGE, title: "Casa", position: 1 }],
      openReports: [
        { reason: "wrong_translation", details: "é pães", count: 2 },
        { reason: "typo", details: null, count: 1 },
      ],
    });
    const [reports] = findQueries(fake, "content_reports");
    expect(opsOf(reports)).toEqual([
      "select(reason, details)",
      "eq(status,open)",
      `eq(word_id,${W1})`,
    ]);
  });

  it("works for a word outside any stage and handles not found / error", async () => {
    fake.onQuery((query) => (query.table === "words" ? { data: row } : { data: null }));
    await expect(content.getWord(W1)).resolves.toMatchObject({ stages: [], openReports: [] });
    expect(findQueries(fake, "stages")).toHaveLength(0);
    fake.onQuery(() => ({ data: null }));
    await expect(content.getWord(W1)).resolves.toBeNull();
    fake.onQuery(() => ({ error: DB_ERROR }));
    await expect(content.getWord(W1)).resolves.toBe("error");
  });
});

describe("listContentReportGroups (never exposes who reported)", () => {
  type ContentReportRow = {
    id: string;
    word_id: string | null;
    sentence_id: string | null;
    stage_id: string | null;
    game_type: string | null;
    reason: string;
    details: string | null;
    status: string;
    created_at: string;
    resolution_note: string | null;
  };
  const rows: ContentReportRow[] = [
    {
      id: "r1",
      word_id: W1,
      sentence_id: null,
      stage_id: null,
      game_type: "quick_quiz",
      reason: "wrong_translation",
      details: "d1",
      status: "open",
      created_at: "2026-11-01T10:00:00Z",
      resolution_note: null,
    },
    {
      id: "r2",
      word_id: W1,
      sentence_id: null,
      stage_id: null,
      game_type: "quick_quiz",
      reason: "wrong_translation",
      details: null,
      status: "open",
      created_at: "2026-11-01T12:00:00Z",
      resolution_note: null,
    },
    {
      id: "r3",
      word_id: W1,
      sentence_id: null,
      stage_id: null,
      game_type: null,
      reason: "typo",
      details: "d3",
      status: "open",
      created_at: "2026-11-01T09:00:00Z",
      resolution_note: null,
    },
    {
      id: "r4",
      word_id: null,
      sentence_id: S1,
      stage_id: null,
      game_type: "unknown_game",
      reason: "other",
      details: null,
      status: "open",
      created_at: "2026-11-01T11:00:00Z",
      resolution_note: null,
    },
    {
      id: "r5",
      word_id: null,
      sentence_id: null,
      stage_id: STAGE,
      game_type: null,
      reason: "other",
      details: null,
      status: "open",
      created_at: "2026-11-01T11:30:00Z",
      resolution_note: null,
    },
    {
      id: "r6",
      word_id: W2,
      sentence_id: null,
      stage_id: null,
      game_type: null,
      reason: "other",
      details: null,
      status: "open",
      created_at: "2026-11-01T11:40:00Z",
      resolution_note: null,
    },
    {
      id: "r7",
      word_id: null,
      sentence_id: null,
      stage_id: null,
      game_type: null,
      reason: "other",
      details: null,
      status: "open",
      created_at: "2026-11-01T11:50:00Z",
      resolution_note: null,
    },
  ];

  function serve(data: typeof rows): void {
    fake.onQuery((query) => {
      switch (query.table) {
        case "content_reports":
          return { data };
        case "words":
          return { data: [{ id: W1, en: "bread", pt: "pão" }] };
        case "sentences":
          return { data: [{ id: S1, en: "I eat bread." }] };
        case "stages":
          return { data: [] };
        case "game_types":
          return { data: [{ code: "quick_quiz", name_pt: "Quiz relâmpago" }] };
        default:
          return undefined;
      }
    });
  }

  it("groups by (target, reason), labels targets and counts without reporter ids", async () => {
    serve(rows);
    const groups = await content.listContentReportGroups("open");
    expect(groups?.map((g) => [g.label, g.reason, g.count, g.gameName])).toEqual([
      ["bread — pão", "wrong_translation", 2, "Quiz relâmpago"],
      ["bread — pão", "typo", 1, null],
      ["Frase: I eat bread.", "other", 1, "unknown_game"],
      ["Etapa: removida", "other", 1, null],
      ["Palavra removida", "other", 1, null],
      ["Conteúdo removido", "other", 1, null],
    ]);
    expect(groups?.[0]).toMatchObject({
      key: `${W1}:wrong_translation:open`,
      ids: ["r1", "r2"],
      details: ["d1"],
      firstAt: "2026-11-01T10:00:00Z",
      lastAt: "2026-11-01T12:00:00Z",
    });
    const [reports] = findQueries(fake, "content_reports");
    const columns = String(opValue(reports!, "select"));
    expect(columns).not.toContain("reporter");
    expect(opsOf(reports)).toEqual(expect.arrayContaining(["limit(500)", "eq(status,open)"]));
  });

  it("keeps at most 5 details and widens firstAt backwards", async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({
      ...rows[0]!,
      id: `x${i}`,
      details: `d${i}`,
      created_at: `2026-11-01T1${9 - i}:00:00Z`,
    }));
    serve(many);
    const [group] = (await content.listContentReportGroups("open")) ?? [];
    expect(group?.details).toEqual(["d0", "d1", "d2", "d3", "d4"]);
    expect(group?.firstAt).toBe("2026-11-01T13:00:00Z");
    expect(group?.lastAt).toBe("2026-11-01T19:00:00Z");
  });

  it("separates resolved and dismissed in the closed list and orders newest first", async () => {
    serve([
      { ...rows[0]!, status: "resolved", resolution_note: "Corrigido" },
      { ...rows[1]!, status: "dismissed", resolution_note: "Não é erro" },
    ]);
    const groups = await content.listContentReportGroups("closed");
    expect(groups?.map((g) => [g.status, g.resolutionNote])).toEqual([
      ["resolved", "Corrigido"],
      ["dismissed", "Não é erro"],
    ]);
    const [reports] = findQueries(fake, "content_reports");
    expect(opsOf(reports)).toEqual(
      expect.arrayContaining([
        'order(created_at,{"ascending":false})',
        'in(status,["resolved","dismissed"])',
      ]),
    );
  });

  it("skips target lookups without targets and returns null on error", async () => {
    serve([]);
    await expect(content.listContentReportGroups("open")).resolves.toEqual([]);
    expect(fake.queries.map((query) => query.table).sort()).toEqual([
      "content_reports",
      "game_types",
    ]);
    fake.onQuery(() => ({ error: DB_ERROR }));
    await expect(content.listContentReportGroups("open")).resolves.toBeNull();
  });
});

describe("counters, compat and settings", () => {
  it("countOpenContentReports counts only open reports (0 when unknown)", async () => {
    fake.onQuery(() => ({ count: 7 }));
    await expect(content.countOpenContentReports()).resolves.toBe(7);
    expect(opsOf(fake.queries[0])).toEqual([
      'select(id,{"count":"exact","head":true})',
      "eq(status,open)",
    ]);
    fake.onQuery(() => ({ count: null }));
    await expect(content.countOpenContentReports()).resolves.toBe(0);
  });

  it("getStageCompat splits compatible and missing games, with names", async () => {
    fake.onRpc(() => ({
      data: {
        game_types: [
          { code: "memory", compatible: true },
          { code: "crossword", compatible: false },
          { code: "mystery", compatible: true },
          null,
          { code: 7 },
        ],
      },
    }));
    fake.onQuery(() => ({
      data: [
        { code: "memory", name_pt: "Jogo da memória" },
        { code: "crossword", name_pt: "Palavras cruzadas" },
      ],
    }));
    await expect(content.getStageCompat(STAGE)).resolves.toEqual({
      compatible: ["Jogo da memória", "mystery"],
      missing: ["Palavras cruzadas"],
      total: 3,
    });
    expect(fake.rpcCalls).toEqual([{ name: "get_stage_content", args: { p_stage_id: STAGE } }]);
    expect(hasOp(fake.queries[0]!, "eq", "active", true)).toBe(true);
  });

  it("getStageCompat returns null for an unpublished stage or an unexpected payload", async () => {
    for (const response of [
      { error: { code: "P0001", message: "STAGE_NOT_AVAILABLE" } },
      { data: null },
      { data: [] },
      { data: { game_types: "x" } },
    ]) {
      fake.onRpc(() => response);
      await expect(content.getStageCompat(STAGE)).resolves.toBeNull();
    }
  });

  it("getSettingsRow reads the single row (id = 1) or reports 'error'", async () => {
    fake.onQuery(() => ({ data: { season_name: "T1" } }));
    await expect(content.getSettingsRow()).resolves.toEqual({ season_name: "T1" });
    expect(hasOp(fake.queries[0]!, "eq", "id", 1)).toBe(true);
    fake.onQuery(() => ({ error: DB_ERROR }));
    await expect(content.getSettingsRow()).resolves.toBe("error");
  });
});
