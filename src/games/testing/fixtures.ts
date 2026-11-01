// src/games/testing/fixtures.ts — conteúdo REAL do banco local para os testes dos jogos (contrato O2-FE-02 §5).
// stages.json: dump de l1-s01, l3-s06 e l5-s12 (palavras de stage_words por position, frases publicadas e
// stage_crossword_layout convertido para CrosswordLayout). game-types.json: faixas e tempos mínimos dos 12 jogos.
import type {
  CrosswordLayout,
  GameContent,
  GameSentence,
  GameSlug,
  GameWord,
} from "@/games/engine/types";
import gameTypesJson from "./fixtures/game-types.json";
import stagesJson from "./fixtures/stages.json";

export const FIXTURE_STAGE_KEYS = ["l1-s01", "l3-s06", "l5-s12"] as const;
export type FixtureStageKey = (typeof FIXTURE_STAGE_KEYS)[number];

export type FixtureGameType = {
  code: string;
  min_items: number;
  max_items: number;
  review_min_items: number | null;
  min_seconds: number;
  min_seconds_per_item: number;
};

type FixtureStage = {
  stageId: string;
  words: GameWord[];
  sentences: GameSentence[];
  crossword: CrosswordLayout | null;
};

const STAGES = stagesJson as unknown as Record<FixtureStageKey, FixtureStage>;
export const FIXTURE_GAME_TYPES = gameTypesJson as readonly FixtureGameType[];

/** Jogos que contam frases (game_types.uses_sentences) e não palavras como material. */
const SENTENCE_GAMES: readonly GameSlug[] = ["sentence-order"];

function dbCode(slug: GameSlug): string {
  return slug === "word-scramble" ? "scramble" : slug.replace(/-/g, "_");
}

export function fixtureGameType(slug: GameSlug): FixtureGameType {
  const found = FIXTURE_GAME_TYPES.find((g) => g.code === dbCode(slug));
  if (!found) throw new Error(`game type ausente na fixture: ${slug}`);
  return found;
}

/** Dados crus de uma etapa da fixture (sem faixa de itens). */
export function fixtureStage(stageKey: FixtureStageKey): FixtureStage {
  return STAGES[stageKey];
}

/** Conteúdo de etapa (mode "stage") com minItems/maxItems do jogo. */
export function stageFixture(
  stageKey: FixtureStageKey,
  slug: GameSlug,
  mode: "stage" | "free" = "stage",
): GameContent {
  const stage = STAGES[stageKey];
  const gt = fixtureGameType(slug);
  const material = SENTENCE_GAMES.includes(slug) ? stage.sentences.length : stage.words.length;
  return {
    mode,
    stageId: stage.stageId,
    words: stage.words,
    sentences: stage.sentences,
    crossword: stage.crossword,
    minItems: gt.min_items,
    maxItems: Math.min(gt.max_items, material),
  };
}

/** Revisão (mode "review", stageId null): as primeiras `wordCount` palavras de l1-s01 + l3-s06, piso review_min_items. */
export function reviewFixture(slug: "quick-quiz" | "match-pairs", wordCount: number): GameContent {
  const gt = fixtureGameType(slug);
  const pool = [...STAGES["l1-s01"].words, ...STAGES["l3-s06"].words];
  const words = pool.slice(0, Math.max(0, wordCount));
  return {
    mode: "review",
    stageId: null,
    words,
    sentences: [],
    crossword: null,
    minItems: gt.review_min_items ?? gt.min_items,
    maxItems: Math.min(gt.max_items, words.length),
  };
}
