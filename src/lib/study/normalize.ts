// Normalizadores PUROS do JSON das RPCs de estudo/jogo (validados com Zod) → tipos do app em camelCase.
// Sem "server-only" para poder ser testado; quem chama é `queries.ts`/`actions.ts` (servidor).
import {
  GAME_SLUGS,
  type GameContent,
  type GameMode,
  type GameSlug,
  type GameWord,
} from "@/games/engine/types";
import { slugFromDbCode } from "@/lib/games";
import { gameSessionResultMessage } from "@/lib/errors";
import { z } from "@/lib/zod";

import type { GameRejectedPayload, GameResultPayload, GameTypeInfo, XpSettings } from "./types";

// ---------------------------------------------------------------------------------------------
// Slugs
// ---------------------------------------------------------------------------------------------

export function isGameSlug(value: unknown): value is GameSlug {
  return typeof value === "string" && (GAME_SLUGS as readonly string[]).includes(value);
}

/** Converte códigos do banco em slugs conhecidos (desconhecidos são descartados). */
export function codesToSlugs(codes: readonly string[]): GameSlug[] {
  const out: GameSlug[] = [];
  for (const code of codes) {
    const slug = slugFromDbCode(code);
    if (isGameSlug(slug) && !out.includes(slug)) out.push(slug);
  }
  return out;
}

const codeList = z
  .array(z.string())
  .nullish()
  .transform((v) => codesToSlugs(v ?? []));
const int = z.number().int();
const num = z.coerce.number();

// ---------------------------------------------------------------------------------------------
// get_study_path
// ---------------------------------------------------------------------------------------------

export type StudyStage = {
  id: string;
  key: string;
  position: number;
  title: string;
  unlocked: boolean;
  completed: boolean;
  gamesCompleted: number;
  gameTypesCompleted: GameSlug[];
  compatibleGames: GameSlug[];
};

export type StudyLevel = {
  id: string;
  code: string;
  position: number;
  cefr: string;
  title: string;
  description: string;
  stages: StudyStage[];
};

const studyStageSchema = z.object({
  id: z.string(),
  key: z.string(),
  position: int,
  title: z.string(),
  unlocked: z.boolean(),
  completed: z.boolean(),
  games_completed: int,
  game_types_completed: codeList,
  compatible_games: codeList,
});

const studyLevelSchema = z.object({
  id: z.string(),
  code: z.string(),
  position: int,
  cefr: z.string(),
  title: z.string(),
  description: z.string().nullish(),
  stages: z.array(studyStageSchema).nullish(),
});

/** `get_study_path` → níveis em ordem com etapas em ordem; JSON inválido → null. */
export function parseStudyPath(json: unknown): StudyLevel[] | null {
  const parsed = z.array(studyLevelSchema).safeParse(json ?? []);
  if (!parsed.success) return null;
  return parsed.data
    .map((level) => ({
      id: level.id,
      code: level.code,
      position: level.position,
      cefr: level.cefr,
      title: level.title,
      description: level.description ?? "",
      stages: (level.stages ?? [])
        .map((s) => ({
          id: s.id,
          key: s.key,
          position: s.position,
          title: s.title,
          unlocked: s.unlocked,
          completed: s.completed,
          gamesCompleted: s.games_completed,
          gameTypesCompleted: s.game_types_completed,
          compatibleGames: s.compatible_games,
        }))
        .sort((a, b) => a.position - b.position),
    }))
    .sort((a, b) => a.position - b.position);
}

/** A etapa "atual": a 1ª desbloqueada e não concluída na ordem da trilha (ou null se tudo concluído/bloqueado). */
export function currentStage(levels: readonly StudyLevel[]): StudyStage | null {
  for (const level of levels) {
    for (const stage of level.stages) if (stage.unlocked && !stage.completed) return stage;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Palavras (get_stage_content.words e due_reviews)
// ---------------------------------------------------------------------------------------------

const wordSchema = z.object({
  id: z.string(),
  key: z.string(),
  en: z.string(),
  pt: z.string(),
  part_of_speech: z.string().nullish(),
  emoji: z.string().nullish(),
  example_en: z.string().nullish(),
  example_pt: z.string().nullish(),
  distractors_en: z.array(z.string()).nullish(),
  distractors_pt: z.array(z.string()).nullish(),
  crossword_clue: z.string().nullish(),
});

type WordRow = z.infer<typeof wordSchema>;

function toGameWord(w: WordRow): GameWord {
  return {
    id: w.id,
    key: w.key,
    en: w.en,
    pt: w.pt,
    partOfSpeech: w.part_of_speech ?? "",
    emoji: w.emoji ?? null,
    exampleEn: w.example_en ?? "",
    examplePt: w.example_pt ?? "",
    distractorsEn: w.distractors_en ?? [],
    distractorsPt: w.distractors_pt ?? [],
    crosswordClue: w.crossword_clue ?? "",
  };
}

export type DueReviewWord = GameWord & { box: number; nextReviewDate: string };

const dueRowSchema = wordSchema.omit({ id: true }).extend({
  word_id: z.string(),
  box: num,
  next_review_date: z.string(),
});

/** `due_reviews(limit)` → palavras da revisão (ordem do servidor); inválido → null. */
export function parseDueReviews(rows: unknown): DueReviewWord[] | null {
  const parsed = z.array(dueRowSchema).safeParse(rows ?? []);
  if (!parsed.success) return null;
  return parsed.data.map((r) => ({
    ...toGameWord({ ...r, id: r.word_id }),
    box: r.box,
    nextReviewDate: r.next_review_date,
  }));
}

// ---------------------------------------------------------------------------------------------
// get_stage_content
// ---------------------------------------------------------------------------------------------

export type StageGameType = {
  slug: GameSlug;
  name: string;
  minItems: number;
  maxItems: number;
  usesSentences: boolean;
  apt: number;
  minApt: number;
  compatible: boolean;
};

export type StageDetail = {
  stage: { id: string; key: string; position: number; title: string };
  level: { id: string; code: string; position: number; cefr: string; title: string };
  unlocked: boolean;
  progress: {
    gameTypesCompleted: GameSlug[];
    gamesCompleted: number;
    gamesRequired: number;
    completed: boolean;
  };
  words: GameWord[];
  sentences: GameContent["sentences"][number][];
  crossword: GameContent["crossword"];
  gameTypes: StageGameType[];
  compatibleGames: GameSlug[];
  suggestedGames: GameSlug[];
};

const crosswordSchema = z
  .object({
    rows: int,
    cols: int,
    entries: z.array(
      z.object({
        word_id: z.string(),
        number: int,
        direction: z.enum(["across", "down"]),
        start_row: int,
        start_col: int,
        length: int,
      }),
    ),
  })
  .nullish();

const stageContentSchema = z.object({
  stage: z.object({ id: z.string(), key: z.string(), position: int, title: z.string() }),
  level: z.object({
    id: z.string(),
    code: z.string(),
    position: int,
    cefr: z.string(),
    title: z.string(),
  }),
  unlocked: z.boolean(),
  progress: z.object({
    game_types_completed: codeList,
    games_completed: int,
    games_required: int.nullish(),
    completed: z.boolean(),
  }),
  words: z.array(wordSchema).nullish(),
  sentences: z
    .array(
      z.object({
        id: z.string(),
        en: z.string(),
        pt: z.string(),
        target_word_id: z.string().nullish(),
      }),
    )
    .nullish(),
  game_types: z
    .array(
      z.object({
        code: z.string(),
        name_pt: z.string(),
        min_items: int,
        max_items: int,
        uses_sentences: z.boolean(),
        apt: int,
        min_apt: int,
        compatible: z.boolean(),
      }),
    )
    .nullish(),
  compatible_games: codeList,
  suggested_games: codeList,
  crossword: crosswordSchema,
});

/** `get_stage_content` → detalhe da etapa; JSON inválido → null. */
export function parseStageContent(json: unknown): StageDetail | null {
  const parsed = stageContentSchema.safeParse(json);
  if (!parsed.success) return null;
  const d = parsed.data;
  const gameTypes: StageGameType[] = [];
  for (const g of d.game_types ?? []) {
    const slug = slugFromDbCode(g.code);
    if (!isGameSlug(slug)) continue;
    gameTypes.push({
      slug,
      name: g.name_pt,
      minItems: g.min_items,
      maxItems: g.max_items,
      usesSentences: g.uses_sentences,
      apt: g.apt,
      minApt: g.min_apt,
      compatible: g.compatible,
    });
  }
  return {
    stage: d.stage,
    level: d.level,
    unlocked: d.unlocked,
    progress: {
      gameTypesCompleted: d.progress.game_types_completed,
      gamesCompleted: d.progress.games_completed,
      gamesRequired: d.progress.games_required ?? 3,
      completed: d.progress.completed,
    },
    words: (d.words ?? []).map(toGameWord),
    sentences: (d.sentences ?? []).map((s) => ({
      id: s.id,
      en: s.en,
      pt: s.pt,
      targetWordId: s.target_word_id ?? null,
    })),
    crossword: d.crossword
      ? {
          rows: d.crossword.rows,
          cols: d.crossword.cols,
          entries: d.crossword.entries.map((e) => ({
            wordId: e.word_id,
            number: e.number,
            direction: e.direction,
            row: e.start_row,
            col: e.start_col,
            length: e.length,
          })),
        }
      : null,
    gameTypes,
    compatibleGames: d.compatible_games,
    suggestedGames: d.suggested_games,
  };
}

// ---------------------------------------------------------------------------------------------
// game_types e settings
// ---------------------------------------------------------------------------------------------

const gameTypeRowSchema = z.object({
  code: z.string(),
  name_pt: z.string(),
  min_items: int,
  max_items: int,
  review_min_items: int.nullish(),
  min_seconds: num,
  min_seconds_per_item: num,
  uses_sentences: z.boolean(),
  review_allowed: z.boolean(),
});

export function parseGameTypes(rows: unknown): GameTypeInfo[] | null {
  const parsed = z.array(gameTypeRowSchema).safeParse(rows ?? []);
  if (!parsed.success) return null;
  const out: GameTypeInfo[] = [];
  for (const r of parsed.data) {
    const slug = slugFromDbCode(r.code);
    if (!isGameSlug(slug)) continue;
    out.push({
      slug,
      code: r.code,
      name: r.name_pt,
      minItems: r.min_items,
      maxItems: r.max_items,
      reviewMinItems: r.review_min_items ?? null,
      minSeconds: r.min_seconds,
      minSecondsPerItem: r.min_seconds_per_item,
      usesSentences: r.uses_sentences,
      reviewAllowed: r.review_allowed,
    });
  }
  return out;
}

const settingsSchema = z.object({
  xp_game_base: int,
  xp_per_correct: int,
  xp_game_cap: int,
  xp_perfect_bonus: int,
  xp_daily_cap: int,
});

/** Padrões do banco (gamificacao.md §1), usados se a leitura falhar — só afetam a exibição do detalhamento. */
export const DEFAULT_XP_SETTINGS: XpSettings = {
  gameBase: 10,
  perCorrect: 1,
  gameCap: 20,
  perfectBonus: 5,
  dailyCap: 600,
};

export function parseXpSettings(row: unknown): XpSettings {
  const parsed = settingsSchema.safeParse(row);
  if (!parsed.success) return DEFAULT_XP_SETTINGS;
  return {
    gameBase: parsed.data.xp_game_base,
    perCorrect: parsed.data.xp_per_correct,
    gameCap: parsed.data.xp_game_cap,
    perfectBonus: parsed.data.xp_perfect_bonus,
    dailyCap: parsed.data.xp_daily_cap,
  };
}

// ---------------------------------------------------------------------------------------------
// Conteúdo da partida (GameContent) por jogo e modo
// ---------------------------------------------------------------------------------------------

/**
 * Faixa de itens aceita pelo servidor para o jogo no modo: [min_items | review_min_items, max_items] e
 * ≤ material publicado (palavras, ou frases nos jogos de frase) — contrato §2.
 */
export function buildGameContent(input: {
  mode: GameMode;
  stageId: string | null;
  words: readonly GameWord[];
  sentences?: GameContent["sentences"];
  crossword?: GameContent["crossword"];
  gameType: Pick<GameTypeInfo, "minItems" | "maxItems" | "reviewMinItems" | "usesSentences">;
}): GameContent {
  const sentences = input.mode === "review" ? [] : (input.sentences ?? []);
  const material = input.gameType.usesSentences ? sentences.length : input.words.length;
  const minItems =
    input.mode === "review"
      ? (input.gameType.reviewMinItems ?? input.gameType.minItems)
      : input.gameType.minItems;
  return {
    mode: input.mode,
    stageId: input.mode === "review" ? null : input.stageId,
    words: input.words,
    sentences,
    crossword: input.mode === "review" ? null : (input.crossword ?? null),
    minItems,
    maxItems: Math.min(input.gameType.maxItems, material),
  };
}

// ---------------------------------------------------------------------------------------------
// complete_game_session
// ---------------------------------------------------------------------------------------------

const resultSchema = z.object({
  status: z.enum(["completed", "failed"]),
  xp_awarded: int,
  xp_today: int,
  daily_cap_reached: z.boolean(),
  xp_total: int,
  level: int,
  level_up: z.boolean(),
  streak: z.object({
    current: int,
    longest: int,
    freezes: int,
    extended: z.boolean(),
    freezes_used: int,
  }),
  daily_goal: z.object({ minutes_today: num, goal_minutes: num, reached: z.boolean() }),
  stage: z
    .object({
      stage_id: z.string(),
      games_completed: int,
      game_types_completed: codeList,
      completed: z.boolean(),
      just_completed: z.boolean(),
      next_stage_id: z.string().nullish(),
    })
    .nullish(),
  words_learned: int,
  new_achievements: z.array(z.object({ code: z.string(), title_pt: z.string() })).nullish(),
});

const rejectedSchema = z.object({ status: z.literal("rejected"), reason: z.string().nullish() });

/** `complete_game_session` → payload tipado; JSON inesperado → null. */
export function parseCompletionResult(
  json: unknown,
): GameResultPayload | GameRejectedPayload | null {
  const rejected = rejectedSchema.safeParse(json);
  if (rejected.success) {
    const reason = rejected.data.reason ?? "";
    return {
      status: "rejected",
      reason,
      message:
        gameSessionResultMessage({ status: "rejected", reason }) ??
        "Não conseguimos validar esta partida.",
    };
  }
  const parsed = resultSchema.safeParse(json);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    status: d.status,
    xpAwarded: d.xp_awarded,
    xpToday: d.xp_today,
    dailyCapReached: d.daily_cap_reached,
    xpTotal: d.xp_total,
    level: d.level,
    levelUp: d.level_up,
    streak: {
      current: d.streak.current,
      longest: d.streak.longest,
      freezes: d.streak.freezes,
      extended: d.streak.extended,
      freezesUsed: d.streak.freezes_used,
    },
    dailyGoal: {
      minutesToday: d.daily_goal.minutes_today,
      goalMinutes: d.daily_goal.goal_minutes,
      reached: d.daily_goal.reached,
    },
    stage: d.stage
      ? {
          stageId: d.stage.stage_id,
          gamesCompleted: d.stage.games_completed,
          gameTypesCompleted: d.stage.game_types_completed,
          completed: d.stage.completed,
          justCompleted: d.stage.just_completed,
          nextStageId: d.stage.next_stage_id ?? null,
        }
      : null,
    wordsLearned: d.words_learned,
    newAchievements: (d.new_achievements ?? []).map((a) => ({ code: a.code, title: a.title_pt })),
  };
}

// ---------------------------------------------------------------------------------------------
// Entradas das Server Actions
// ---------------------------------------------------------------------------------------------

const uuid = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "uuid inválido");

export const startGameSessionSchema = z
  .object({
    stageId: uuid.nullable(),
    gameCode: z.string().regex(/^[a-z_]{3,32}$/),
    mode: z.enum(["stage", "free", "review"]),
  })
  .refine((v) => (v.mode === "review" ? v.stageId === null : v.stageId !== null), {
    message: "etapa obrigatória fora da revisão",
  });

export const completeGameSessionSchema = z
  .object({
    sessionId: uuid,
    items: int.min(1).max(50),
    correct: int.min(0).max(50),
    wrong: int.min(0).max(5),
    wordResults: z.array(z.object({ wordId: uuid, correct: z.boolean() }).strict()).max(50),
  })
  .refine((v) => v.correct <= v.items, { message: "acertos acima dos itens" });
