// Quiz relâmpago — lógica pura (docs/design/ux/jogos/quick-quiz.md; contrato O2-FE-02 §3).
import { createRng, sample } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound } from "@/games/engine/types";
import {
  itemId,
  norm,
  otherWords,
  pickDistractors,
  roundSize,
  withAnswer,
} from "@/lib/games/round-helpers";

export const QUIZ_TARGET_ITEMS = 10;
/** Cronômetro "Padrão" por pergunta (s). "Tempo em dobro" = × 2. */
export const QUIZ_BASE_SECONDS = 10;
export const QUIZ_MAX_TEXT = 24;

export type QuizDirection = "en-pt" | "pt-en";

export type QuizQuestion = {
  itemId: string;
  direction: QuizDirection;
  /** Palavra do enunciado (EN em "en-pt", PT em "pt-en"). */
  prompt: string;
  options: string[];
  answerIndex: number;
};

export type QuizData = { baseSeconds: number; questions: QuizQuestion[] };

/** Apta: EN e PT ≤ 24 caracteres (igual a `stage_game_compat`). */
export function isQuizWord(word: { en: string; pt: string }): boolean {
  return word.en.length <= QUIZ_MAX_TEXT && word.pt.length <= QUIZ_MAX_TEXT;
}

/**
 * Rodada: até 10 palavras aptas distintas (revisão: piso 1); direções alternadas (1ª EN→PT, 2ª PT→EN…);
 * 4 opções: traduções de outras palavras da mesma classe gramatical → distratores da própria palavra → outras palavras.
 * Revisão com < 4 palavras: começa pelos distratores da própria palavra.
 */
export function buildQuizRound(content: GameContent, seed: number): GameRound<QuizData> | null {
  const rng = createRng(seed);
  const apt = content.words.filter(isQuizWord);
  const size = roundSize(content, apt.length, QUIZ_TARGET_ITEMS);
  if (size === null) return null;

  const fewWords = content.words.length < 4;
  const items: GameItem[] = [];
  const questions: QuizQuestion[] = [];

  sample(rng, apt, size).forEach((word, index) => {
    const direction: QuizDirection = index % 2 === 0 ? "en-pt" : "pt-en";
    const { same, rest } = otherWords(content, word);
    // Outras palavras com a mesma tradução também seriam resposta certa: ficam de fora.
    const keep = (w: { pt: string; en: string }) =>
      norm(w.pt) !== norm(word.pt) && norm(w.en) !== norm(word.en) && isQuizWord(w);
    const pick = (w: { pt: string; en: string }) => (direction === "en-pt" ? w.pt : w.en);
    const own = direction === "en-pt" ? word.distractorsPt : word.distractorsEn;
    const sameTexts = same.filter(keep).map(pick);
    const restTexts = rest.filter(keep).map(pick);
    const groups = fewWords ? [own, sameTexts, restTexts] : [sameTexts, own, restTexts];
    const answer = direction === "en-pt" ? word.pt : word.en;
    const { options, answerIndex } = withAnswer(rng, answer, pickDistractors(rng, answer, groups));

    const id = itemId(index, word.id);
    items.push({ id, wordId: word.id, sentenceId: null, en: word.en, pt: word.pt });
    questions.push({
      itemId: id,
      direction,
      prompt: direction === "en-pt" ? word.en : word.pt,
      options,
      answerIndex,
    });
  });

  return { items, data: { baseSeconds: QUIZ_BASE_SECONDS, questions } };
}
