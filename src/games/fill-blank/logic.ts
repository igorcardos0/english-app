// Complete a frase — lógica pura (docs/design/ux/jogos/fill-blank.md; contrato O2-FE-02 §3).
import { createRng, sample } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound, GameWord } from "@/games/engine/types";
import {
  itemId,
  norm,
  otherWords,
  pickDistractors,
  roundSize,
  withAnswer,
} from "@/lib/games/round-helpers";

export const FILL_TARGET_ITEMS = 5;
export const FILL_MAX_SENTENCE = 80;

export type BlankSentence = {
  itemId: string;
  /** Texto antes e depois da lacuna (frase EN). */
  before: string;
  after: string;
  /** Forma exata da palavra na frase (preenche a lacuna). */
  answerText: string;
  /** Frase completa em inglês e a tradução de apoio. */
  en: string;
  pt: string;
  options: string[];
  answerIndex: number;
};

export type FillBlankData = { sentences: BlankSentence[] };

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Ocorrências da palavra com fronteira de letra, sem diferenciar maiúsculas (igual a `stage_game_compat`). */
export function findWord(sentence: string, word: string): RegExpMatchArray[] {
  if (word.trim() === "") return [];
  const pattern = new RegExp(`(?<![A-Za-z])${escapeRegExp(word)}(?![A-Za-z])`, "gi");
  return [...sentence.matchAll(pattern)];
}

/** Apta: `exampleEn` ≤ 80 caracteres e contém a palavra exatamente 1 vez. */
export function isFillWord(word: Pick<GameWord, "en" | "exampleEn">): boolean {
  return (
    word.exampleEn.length <= FILL_MAX_SENTENCE && findWord(word.exampleEn, word.en).length === 1
  );
}

/**
 * Rodada: até 5 palavras aptas; opções = a palavra + `distractorsEn` (completadas com outras palavras da etapa,
 * mesma classe gramatical primeiro), nunca repetidas nem iguais à resposta.
 */
export function buildFillBlankRound(
  content: GameContent,
  seed: number,
): GameRound<FillBlankData> | null {
  const rng = createRng(seed);
  const apt = content.words.filter(isFillWord);
  const size = roundSize(content, apt.length, FILL_TARGET_ITEMS);
  if (size === null) return null;

  const items: GameItem[] = [];
  const sentences: BlankSentence[] = [];
  sample(rng, apt, size).forEach((word, index) => {
    const match = findWord(word.exampleEn, word.en)[0] as RegExpMatchArray;
    const start = match.index ?? 0;
    const answerText = match[0];
    const { same, rest } = otherWords(content, word);
    // Outra palavra da etapa que também cabe na frase seria uma 2ª resposta: fica de fora.
    const fits = (w: GameWord) => findWord(word.exampleEn, w.en).length === 0;
    const distractors = pickDistractors(rng, word.en, [
      word.distractorsEn.filter((d) => findWord(word.exampleEn, d).length === 0),
      same.filter(fits).map((w) => w.en),
      rest.filter(fits).map((w) => w.en),
    ]);
    const { options, answerIndex } = withAnswer(rng, word.en, distractors);
    const id = itemId(index, word.id);
    items.push({ id, wordId: word.id, sentenceId: null, en: word.en, pt: word.pt });
    sentences.push({
      itemId: id,
      before: word.exampleEn.slice(0, start),
      after: word.exampleEn.slice(start + answerText.length),
      answerText,
      en: word.exampleEn,
      pt: word.examplePt,
      options,
      answerIndex,
    });
  });

  return { items, data: { sentences } };
}

/** A opção escolhida completa a frase? (comparação sem diferenciar maiúsculas) */
export function isRightOption(sentence: BlankSentence, index: number): boolean {
  return norm(sentence.options[index] ?? "") === norm(sentence.answerText);
}
