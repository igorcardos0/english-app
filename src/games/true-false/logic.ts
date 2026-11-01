// Verdadeiro ou falso — lógica pura (docs/design/ux/jogos/true-false.md; contrato O2-FE-02 §3).
import { createRng, randomInt, sample, shuffle } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound } from "@/games/engine/types";
import { itemId, norm, otherWords, pickDistractors, roundSize } from "@/lib/games/round-helpers";

export const TRUE_FALSE_TARGET_ITEMS = 10;
export const TRUE_FALSE_MAX_TEXT = 24;

export type Statement = {
  itemId: string;
  en: string;
  /** Tradução mostrada na afirmação "{en} significa {shownPt}". */
  shownPt: string;
  /** Tradução certa (revelada depois de um erro). */
  correctPt: string;
  isTrue: boolean;
};

export type TrueFalseData = { statements: Statement[] };

export function isTrueFalseWord(word: { en: string; pt: string }): boolean {
  return word.en.length <= TRUE_FALSE_MAX_TEXT && word.pt.length <= TRUE_FALSE_MAX_TEXT;
}

/** Quantas afirmações verdadeiras: metade (ímpar: sorteia entre as duas metades). */
export function trueCount(size: number, roll: number): number {
  const half = Math.floor(size / 2);
  return size % 2 === 0 ? half : half + (roll % 2);
}

/**
 * Rodada: até 10 palavras aptas distintas, metade verdadeiras (± 1). Cada afirmação avalia UMA palavra (a EN).
 * Falsas trocam a tradução pela de outra palavra da etapa (mesma classe gramatical primeiro) ou por um `distractorsPt`.
 */
export function buildTrueFalseRound(
  content: GameContent,
  seed: number,
): GameRound<TrueFalseData> | null {
  const rng = createRng(seed);
  const apt = content.words.filter(isTrueFalseWord);
  const size = roundSize(content, apt.length, TRUE_FALSE_TARGET_ITEMS);
  if (size === null) return null;

  const truths = trueCount(size, randomInt(rng, 2));
  const flags = shuffle(
    rng,
    Array.from({ length: size }, (_, i) => i < truths),
  );

  const items: GameItem[] = [];
  const statements: Statement[] = [];
  sample(rng, apt, size).forEach((word, index) => {
    const { same, rest } = otherWords(content, word);
    const translations = (list: typeof same) =>
      list.filter((w) => isTrueFalseWord(w) && norm(w.pt) !== norm(word.pt)).map((w) => w.pt);
    const [fake] = pickDistractors(
      rng,
      word.pt,
      [translations(same), word.distractorsPt, translations(rest)],
      1,
    );
    // Sem tradução falsa possível, a afirmação fica verdadeira (nunca mente com a própria tradução).
    const isTrue = flags[index] === true || fake === undefined;
    const id = itemId(index, word.id);
    items.push({ id, wordId: word.id, sentenceId: null, en: word.en, pt: word.pt });
    statements.push({
      itemId: id,
      en: word.en,
      shownPt: isTrue ? word.pt : (fake as string),
      correctPt: word.pt,
      isTrue,
    });
  });

  return { items, data: { statements } };
}
