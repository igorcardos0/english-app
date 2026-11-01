import "server-only";

import type { GamePlayerProps } from "@/games/engine/game-player";
import type { GameSlug } from "@/games/engine/types";
import { gameName } from "@/lib/games";

import { buildGameContent, isGameSlug } from "./normalize";
import { getDueReviews, getGameType, getStageContent, getXpSettings, isUuid } from "./queries";

export type PlayLoad = { ok: true; props: GamePlayerProps } | { ok: false; redirectTo: string };

export function stageLabel(levelPosition: number, stagePosition: number): string {
  return `Nível ${levelPosition} · Etapa ${stagePosition}`;
}

/**
 * Props do GamePlayer para uma partida de etapa (`stage`) ou livre (`free`). Regras (estudar.md e jogos/README.md):
 * etapa desbloqueada; `stage` só com jogo sugerido; `free` só com jogo compatível. Senão devolve para onde ir.
 */
export async function loadStagePlay(
  stageId: string,
  slugParam: string,
  mode: "stage" | "free",
): Promise<PlayLoad> {
  const back = mode === "stage" ? `/estudar/etapa/${stageId}` : `/jogos/${slugParam}`;
  if (!isGameSlug(slugParam) || !isUuid(stageId)) {
    return {
      ok: false,
      redirectTo:
        mode === "stage" && isUuid(stageId) ? back : mode === "stage" ? "/estudar" : "/jogos",
    };
  }
  const slug: GameSlug = slugParam;
  const [stageRes, gameType, xpSettings] = await Promise.all([
    getStageContent(stageId),
    getGameType(slug),
    getXpSettings(),
  ]);
  if (!stageRes.ok || !gameType) return { ok: false, redirectTo: back };
  const stage = stageRes.stage;
  const allowed = mode === "stage" ? stage.suggestedGames : stage.compatibleGames;
  if (!stage.unlocked || !allowed.includes(slug)) return { ok: false, redirectTo: back };

  const label = stageLabel(stage.level.position, stage.stage.position);
  return {
    ok: true,
    props: {
      slug,
      gameName: gameName(slug),
      gameCode: gameType.code,
      content: buildGameContent({
        mode,
        stageId,
        words: stage.words,
        sentences: stage.sentences,
        crossword: stage.crossword,
        gameType,
      }),
      timing: { minSeconds: gameType.minSeconds, minSecondsPerItem: gameType.minSecondsPerItem },
      xpSettings,
      insufficientHref: mode === "stage" ? back : `/jogos/${slug}`,
      ctx:
        mode === "stage"
          ? {
              mode: "stage",
              stageId,
              stageLabel: label,
              suggested: stage.suggestedGames.map((s) => ({ slug: s, name: gameName(s) })),
              completedBefore: stage.progress.gameTypesCompleted,
              stageCompletedBefore: stage.progress.completed,
            }
          : { mode: "free", stageId, stageLabel: label },
    },
  };
}

export const REVIEW_GAMES = ["quick-quiz", "match-pairs"] as const;
export type ReviewGame = (typeof REVIEW_GAMES)[number];
/** Ligar pares só com ≥ 4 palavras vencidas (estudar.md › Revisão). */
export const MATCH_PAIRS_REVIEW_MIN = 4;
export const REVIEW_SESSION_WORDS = 10;

export function isReviewGame(value: unknown): value is ReviewGame {
  return value === "quick-quiz" || value === "match-pairs";
}

/** Props do GamePlayer para a revisão: até 10 palavras de `due_reviews`, modo `review`, sem etapa. */
export async function loadReviewPlay(gameParam: string | undefined): Promise<PlayLoad> {
  if (!isReviewGame(gameParam)) return { ok: false, redirectTo: "/revisao" };
  const [due, gameType, xpSettings] = await Promise.all([
    getDueReviews(50),
    getGameType(gameParam),
    getXpSettings(),
  ]);
  if (!due.ok || !gameType || !gameType.reviewAllowed) return { ok: false, redirectTo: "/revisao" };
  const words = due.words.slice(0, REVIEW_SESSION_WORDS);
  if (words.length === 0) return { ok: false, redirectTo: "/revisao" };
  if (gameParam === "match-pairs" && words.length < MATCH_PAIRS_REVIEW_MIN) {
    return { ok: false, redirectTo: "/revisao" };
  }
  return {
    ok: true,
    props: {
      slug: gameParam,
      gameName: gameName(gameParam),
      gameCode: gameType.code,
      content: buildGameContent({ mode: "review", stageId: null, words, gameType }),
      timing: { minSeconds: gameType.minSeconds, minSecondsPerItem: gameType.minSecondsPerItem },
      xpSettings,
      insufficientHref: "/revisao",
      ctx: { mode: "review", dueCount: due.words.length },
    },
  };
}
