import type { GameTileState } from "@/components/games/game-tile";

import type { ItemOutcome } from "./use-item-flow";

/** Campos de texto não recebem atalhos do tabuleiro (WCAG 2.1.4). */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/**
 * Estados das opções: antes da resposta todas `front`; depois, a certa `correct`, a escolhida errada `wrong`
 * e as demais `disabled` (feedback nunca só por cor: GameTile põe os glifos check/close).
 */
export function optionStates(
  outcome: ItemOutcome | null,
  answerIndex: number,
  count: number,
): GameTileState[] {
  return Array.from({ length: count }, (_, index) => {
    if (!outcome) return "front";
    if (index === answerIndex) return "correct";
    if (index === outcome.choice) return "wrong";
    return "disabled";
  });
}
