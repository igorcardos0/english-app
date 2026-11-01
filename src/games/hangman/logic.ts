// src/games/hangman/logic.ts — Forca (docs/design/ux/jogos/hangman.md). Puro e determinístico: mesma (content, seed) → mesma rodada.
import { createRng, sample } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound } from "@/games/engine/types";

/** Palavras por partida (spec) e mínimo de aptas para a etapa ser compatível (game_types.min_apt). */
export const HANGMAN_TARGET = 6;
export const HANGMAN_MIN_APT = 4;
/** Energia do Bit por palavra (separada das vidas). */
export const HANGMAN_ENERGY = 6;
export const HANGMAN_MAX_HINTS = 3;
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/** Aptidão igual ao servidor (stage_game_compat › hangman): só A–Z, 3–10 letras. */
export function isHangmanWord(en: string): boolean {
  return /^[A-Za-z]{3,10}$/.test(en);
}

const PART_OF_SPEECH_PT: Record<string, string> = {
  noun: "substantivo",
  verb: "verbo",
  adjective: "adjetivo",
  adverb: "advérbio",
  preposition: "preposição",
  interjection: "interjeição",
  phrase: "expressão",
};

export function partOfSpeechPt(partOfSpeech: string): string {
  return PART_OF_SPEECH_PT[partOfSpeech] ?? partOfSpeech;
}

export type HangmanWord = {
  itemId: string;
  wordId: string;
  /** EN em maiúsculas (A–Z). */
  answer: string;
  en: string;
  pt: string;
  partOfSpeech: string;
  emoji: string | null;
};

export type HangmanData = { words: readonly HangmanWord[] };

export function buildHangmanRound(
  content: GameContent,
  seed: number,
): GameRound<HangmanData> | null {
  const seen = new Set<string>();
  const apt = content.words.filter((word) => {
    if (!isHangmanWord(word.en)) return false;
    const key = word.en.toUpperCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const minimum = Math.max(HANGMAN_MIN_APT, content.minItems);
  const count = Math.min(HANGMAN_TARGET, apt.length, content.maxItems);
  if (apt.length < HANGMAN_MIN_APT || count < minimum) return null;

  const chosen = sample(createRng(seed), apt, count);
  const words: HangmanWord[] = chosen.map((word) => ({
    itemId: word.id,
    wordId: word.id,
    answer: word.en.toUpperCase(),
    en: word.en,
    pt: word.pt,
    partOfSpeech: word.partOfSpeech,
    emoji: word.emoji,
  }));
  const items: GameItem[] = words.map((word) => ({
    id: word.itemId,
    wordId: word.wordId,
    sentenceId: null,
    en: word.en,
    pt: word.pt,
  }));
  return { items, data: { words } };
}

export type HangmanStatus = "playing" | "won" | "lost";

export type HangmanWordState = {
  /** Letras tentadas (inclui as reveladas pela dica), em ordem. */
  guessed: readonly string[];
  /** Letras reveladas pela dica (não gastam energia). */
  hinted: readonly string[];
  energy: number;
  status: HangmanStatus;
};

export function initialHangmanState(): HangmanWordState {
  return { guessed: [], hinted: [], energy: HANGMAN_ENERGY, status: "playing" };
}

function positionsOf(answer: string, letter: string): number[] {
  const positions: number[] = [];
  for (let i = 0; i < answer.length; i += 1) if (answer[i] === letter) positions.push(i);
  return positions;
}

function isSolved(answer: string, guessed: readonly string[]): boolean {
  return answer.split("").every((letter) => guessed.includes(letter));
}

export type GuessResult = {
  state: HangmanWordState;
  result: "hit" | "miss" | "repeat" | "ignored";
  /** Posições (base 0) da letra na palavra — vazias num erro. */
  positions: number[];
};

/** Tenta uma letra (A–Z, qualquer caixa). Repetida ou fora de jogo não muda nada. */
export function guessLetter(word: HangmanWord, state: HangmanWordState, raw: string): GuessResult {
  const letter = raw.toUpperCase();
  if (state.status !== "playing" || !/^[A-Z]$/.test(letter)) {
    return { state, result: "ignored", positions: [] };
  }
  if (state.guessed.includes(letter)) return { state, result: "repeat", positions: [] };
  const guessed = [...state.guessed, letter];
  const positions = positionsOf(word.answer, letter);
  if (positions.length > 0) {
    const status: HangmanStatus = isSolved(word.answer, guessed) ? "won" : "playing";
    return { state: { ...state, guessed, status }, result: "hit", positions };
  }
  const energy = Math.max(0, state.energy - 1);
  return {
    state: { ...state, guessed, energy, status: energy === 0 ? "lost" : "playing" },
    result: "miss",
    positions: [],
  };
}

/** Dica: revela a letra da 1ª casa oculta (todas as posições dela), sem gastar energia. null = nada a revelar. */
export function applyHangmanHint(
  word: HangmanWord,
  state: HangmanWordState,
): { state: HangmanWordState; letter: string; positions: number[] } | null {
  if (state.status !== "playing") return null;
  const letter = word.answer.split("").find((l) => !state.guessed.includes(l));
  if (!letter) return null;
  const guessed = [...state.guessed, letter];
  const status: HangmanStatus = isSolved(word.answer, guessed) ? "won" : "playing";
  return {
    state: { ...state, guessed, hinted: [...state.hinted, letter], status },
    letter,
    positions: positionsOf(word.answer, letter),
  };
}

/** Casas da palavra: letra revelada ou null (vazia). */
export function maskedAnswer(word: HangmanWord, state: HangmanWordState): (string | null)[] {
  return word.answer.split("").map((letter) => (state.guessed.includes(letter) ? letter : null));
}

export type KeyState = "default" | "used-correct" | "used-wrong";

export function keyStateOf(word: HangmanWord, state: HangmanWordState, letter: string): KeyState {
  if (!state.guessed.includes(letter)) return "default";
  return word.answer.includes(letter) ? "used-correct" : "used-wrong";
}

/** Rótulo das casas para leitor de tela: "Palavra de 7 letras: K, vazia, T…". */
export function maskedLabel(masked: readonly (string | null)[]): string {
  return `Palavra de ${masked.length} letras: ${masked.map((l) => l ?? "vazia").join(", ")}`;
}
