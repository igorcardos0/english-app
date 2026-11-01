// src/games/word-scramble/logic.ts — Palavra embaralhada (docs/design/ux/jogos/word-scramble.md). Puro e determinístico.
import { createRng, type Rng, sample, seedFromString, shuffle } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound } from "@/games/engine/types";

export const SCRAMBLE_TARGET = 6;
export const SCRAMBLE_MIN_APT = 4;
export const SCRAMBLE_MAX_HINTS = 3;

/** Aptidão igual ao servidor (stage_game_compat › scramble): só A–Z, 3–8 letras, ≥ 2 letras distintas. */
export function isScrambleWord(en: string): boolean {
  return /^[A-Za-z]{3,8}$/.test(en) && new Set(en.toLowerCase()).size >= 2;
}

/** Embaralha as letras com o rng; nunca devolve a ordem original (≥ 2 letras distintas garantem saída). */
export function scrambleLetters(answer: string, rng: Rng): string[] {
  const letters = answer.split("");
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = shuffle(rng, letters);
    if (candidate.join("") !== answer) return candidate;
  }
  // Raro (palavra quase toda de uma letra só): gira até sair diferente — determinístico.
  for (let shift = 1; shift < letters.length; shift += 1) {
    const rotated = [...letters.slice(shift), ...letters.slice(0, shift)];
    if (rotated.join("") !== answer) return rotated;
  }
  return letters; // inalcançável com ≥ 2 letras distintas
}

export type ScrambleWord = {
  itemId: string;
  wordId: string;
  /** EN em maiúsculas. */
  answer: string;
  en: string;
  pt: string;
  emoji: string | null;
  /** Letras do banco na ordem inicial (embaralhada ≠ answer). */
  bank: readonly string[];
};

export type ScrambleData = { words: readonly ScrambleWord[] };

export function buildScrambleRound(
  content: GameContent,
  seed: number,
): GameRound<ScrambleData> | null {
  const seen = new Set<string>();
  const apt = content.words.filter((word) => {
    if (!isScrambleWord(word.en)) return false;
    const key = word.en.toUpperCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const minimum = Math.max(SCRAMBLE_MIN_APT, content.minItems);
  const count = Math.min(SCRAMBLE_TARGET, apt.length, content.maxItems);
  if (count < minimum) return null;

  const rng = createRng(seed);
  const chosen = sample(rng, apt, count);
  const words: ScrambleWord[] = chosen.map((word) => {
    const answer = word.en.toUpperCase();
    return {
      itemId: word.id,
      wordId: word.id,
      answer,
      en: word.en,
      pt: word.pt,
      emoji: word.emoji,
      bank: scrambleLetters(answer, rng),
    };
  });
  const items: GameItem[] = words.map((word) => ({
    id: word.itemId,
    wordId: word.wordId,
    sentenceId: null,
    en: word.en,
    pt: word.pt,
  }));
  return { items, data: { words } };
}

export type ScrambleState = {
  /** Casa → índice da letra do banco (null = vazia). */
  slots: readonly (number | null)[];
  /** Casas preenchidas pela dica (travadas). */
  hinted: readonly boolean[];
  /** Ordem de exibição do banco (índices de `bank`); muda com "Embaralhar". */
  order: readonly number[];
  shuffles: number;
};

export function initialScrambleState(word: ScrambleWord): ScrambleState {
  return {
    slots: word.bank.map(() => null),
    hinted: word.bank.map(() => false),
    order: word.bank.map((_, i) => i),
    shuffles: 0,
  };
}

export function isTileUsed(state: ScrambleState, bankIndex: number): boolean {
  return state.slots.includes(bankIndex);
}

export function slotLetters(word: ScrambleWord, state: ScrambleState): (string | null)[] {
  return state.slots.map((idx) => (idx === null ? null : (word.bank[idx] ?? null)));
}

export function isComplete(state: ScrambleState): boolean {
  return state.slots.every((idx) => idx !== null);
}

/** Coloca a letra do banco na próxima casa vazia. Devolve o mesmo estado se não couber. */
export function placeTile(state: ScrambleState, bankIndex: number): ScrambleState {
  if (bankIndex < 0 || bankIndex >= state.order.length || isTileUsed(state, bankIndex))
    return state;
  const slot = state.slots.indexOf(null);
  if (slot === -1) return state;
  const slots = state.slots.slice();
  slots[slot] = bankIndex;
  return { ...state, slots };
}

/** Digitar: usa a primeira letra igual disponível no banco (na ordem de exibição). */
export function typeLetter(word: ScrambleWord, state: ScrambleState, raw: string): ScrambleState {
  const letter = raw.toUpperCase();
  const bankIndex = state.order.find((idx) => word.bank[idx] === letter && !isTileUsed(state, idx));
  return bankIndex === undefined ? state : placeTile(state, bankIndex);
}

/** Apagar: devolve a última letra colocada (as da dica ficam). */
export function backspace(state: ScrambleState): ScrambleState {
  for (let i = state.slots.length - 1; i >= 0; i -= 1) {
    if (state.slots[i] !== null && !state.hinted[i]) {
      const slots = state.slots.slice();
      slots[i] = null;
      return { ...state, slots };
    }
  }
  return state;
}

/** Limpar: devolve todas (menos as da dica). */
export function clearSlots(state: ScrambleState): ScrambleState {
  return { ...state, slots: state.slots.map((idx, i) => (state.hinted[i] ? idx : null)) };
}

/** Embaralhar: reordena só as letras que ainda estão no banco (as vagas usadas ficam no lugar). */
export function shuffleBank(word: ScrambleWord, state: ScrambleState): ScrambleState {
  const shuffles = state.shuffles + 1;
  const rng = createRng(seedFromString(`${word.itemId}:${shuffles}`));
  const freePositions = state.order
    .map((idx, position) => (isTileUsed(state, idx) ? -1 : position))
    .filter((p) => p !== -1);
  const freeTiles = freePositions.map((p) => state.order[p] as number);
  let next = shuffle(rng, freeTiles);
  if (freeTiles.length > 1 && next.every((idx, i) => idx === freeTiles[i])) {
    next = [...next.slice(1), next[0] as number]; // sempre muda algo quando dá
  }
  const order = state.order.slice();
  freePositions.forEach((position, i) => {
    order[position] = next[i] as number;
  });
  return { ...state, order, shuffles };
}

/**
 * Dica: põe a próxima letra certa na 1ª casa vazia ou errada (uma letra errada ali volta antes ao banco).
 * Se a letra certa estiver presa numa casa posterior, ela sai de lá. null = nada a fazer.
 */
export function applyScrambleHint(
  word: ScrambleWord,
  state: ScrambleState,
): { state: ScrambleState; letter: string; slot: number } | null {
  const target = state.slots.findIndex(
    (idx, i) => idx === null || word.bank[idx] !== word.answer[i],
  );
  if (target === -1) return null;
  const letter = word.answer[target] as string;
  const slots = state.slots.slice();
  slots[target] = null;
  let bankIndex = state.order.find((idx) => word.bank[idx] === letter && !slots.includes(idx));
  if (bankIndex === undefined) {
    // letra presa numa casa posterior não travada (as anteriores a `target` estão certas)
    const from = slots.findIndex(
      (idx, i) => i > target && idx !== null && word.bank[idx] === letter && !state.hinted[i],
    );
    if (from === -1) return null;
    bankIndex = slots[from] as number;
    slots[from] = null;
  }
  slots[target] = bankIndex;
  const hinted = state.hinted.slice();
  hinted[target] = true;
  return { state: { ...state, slots, hinted }, letter, slot: target };
}

export function isCorrect(word: ScrambleWord, state: ScrambleState): boolean {
  return isComplete(state) && slotLetters(word, state).join("") === word.answer;
}
