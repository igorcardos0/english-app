// Contexto de onde a partida foi aberta (decide os botões do ResultPanel e a saída). Serializável: vem do servidor.
import type { GameSlug } from "@/games/engine/types";

export type StagePlayContext = {
  mode: "stage";
  stageId: string;
  /** "Nível 2 · Etapa 5" */
  stageLabel: string;
  /** os 3 jogos sugeridos da etapa, em ordem */
  suggested: readonly { slug: GameSlug; name: string }[];
  /** jogos já concluídos da etapa ANTES desta partida */
  completedBefore: readonly GameSlug[];
  /** etapa já estava concluída (praticar de novo) */
  stageCompletedBefore: boolean;
};

export type FreePlayContext = { mode: "free"; stageId: string; stageLabel: string };

export type ReviewPlayContext = {
  mode: "review";
  /** palavras vencidas no total quando a sessão abriu (até 50) */
  dueCount: number;
};

export type PlayContext = StagePlayContext | FreePlayContext | ReviewPlayContext;

/** Para onde "sair" leva (pausa › Sair, voltar do sistema no resultado). */
export function exitHref(slug: GameSlug, ctx: PlayContext): string {
  if (ctx.mode === "stage") return `/estudar/etapa/${ctx.stageId}`;
  if (ctx.mode === "free") return `/jogos/${slug}`;
  return "/revisao";
}

/** Próximo jogo sugerido ainda não concluído (depois desta partida), ou null. */
export function nextSuggestedGame(
  ctx: StagePlayContext,
  completedNow: readonly GameSlug[],
  current: GameSlug,
): { slug: GameSlug; name: string } | null {
  return ctx.suggested.find((g) => g.slug !== current && !completedNow.includes(g.slug)) ?? null;
}
