// Ordene a frase — lógica pura (docs/design/ux/jogos/sentence-order.md; contrato O2-FE-02 §3).
import { createRng, sample, shuffle } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound, GameSentence } from "@/games/engine/types";
import { itemId, roundSize } from "@/lib/games/round-helpers";

export const ORDER_TARGET_ITEMS = 4;
export const ORDER_MAX_SENTENCE = 60;
export const ORDER_MIN_BLOCKS = 3;
export const ORDER_MAX_BLOCKS = 8;
/** Dica "coloca o próximo bloco certo": até 3 por partida. */
export const ORDER_HINTS = 3;

export type OrderBlock = { id: string; text: string };

export type OrderSentence = {
  itemId: string;
  en: string;
  pt: string;
  /** Pontuação final fixa no fim da linha ("" quando não há). */
  punctuation: string;
  /** Textos dos blocos na ordem certa (como exibidos). */
  answer: string[];
  /** Blocos embaralhados (ordem ≠ da resposta). */
  blocks: OrderBlock[];
};

export type SentenceOrderData = { sentences: OrderSentence[]; hints: number };

const FINAL_PUNCTUATION = /[.?!]$/;

/** Blocos da frase como no banco: tira a pontuação final `[.?!]` e divide por espaço. */
export function splitSentence(en: string): { tokens: string[]; punctuation: string } {
  const match = FINAL_PUNCTUATION.exec(en);
  const punctuation = match ? match[0] : "";
  const body = punctuation ? en.slice(0, -1) : en;
  return { tokens: body.split(" "), punctuation };
}

/** Apta: ≤ 60 caracteres e 3–8 blocos (igual a `stage_game_compat`). */
export function isOrderSentence(sentence: Pick<GameSentence, "en">): boolean {
  if (sentence.en.length > ORDER_MAX_SENTENCE) return false;
  const { tokens } = splitSentence(sentence.en);
  return tokens.length >= ORDER_MIN_BLOCKS && tokens.length <= ORDER_MAX_BLOCKS;
}

/**
 * Texto exibido do bloco: todos em minúsculas, para a maiúscula não denunciar o 1º bloco — exceto "I" (e "I'm"…),
 * siglas e nomes próprios (palavra que aparece igual, com maiúscula, na tradução — ex.: "Maria").
 */
export function displayToken(token: string, index: number, pt: string): string {
  if (index > 0) return token;
  if (/^I($|')/.test(token)) return token;
  const letters = token.replace(/[^A-Za-z]/g, "");
  if (letters.length > 1 && letters === letters.toUpperCase()) return token;
  const bare = token.replace(/[^\p{L}]/gu, "");
  if (bare !== "" && new RegExp(`(^|[^\\p{L}])${bare}([^\\p{L}]|$)`, "u").test(pt)) return token;
  return token.toLocaleLowerCase("en");
}

function sameOrder(blocks: readonly OrderBlock[], answer: readonly string[]): boolean {
  return blocks.every((block, i) => block.text === answer[i]);
}

/** Embaralha até a ordem ser diferente da certa (com textos todos iguais, devolve como está). */
export function scramble(
  rng: () => number,
  blocks: readonly OrderBlock[],
  answer: readonly string[],
): OrderBlock[] {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = shuffle(rng, blocks);
    if (!sameOrder(candidate, answer)) return candidate;
  }
  const rotated = [...blocks.slice(1), ...blocks.slice(0, 1)];
  return sameOrder(rotated, answer) ? [...blocks] : rotated;
}

/** Rodada: até 4 frases aptas (máx. 5, ≤ nº de frases). `wordId` do item = `targetWordId` (se for palavra do conteúdo). */
export function buildSentenceOrderRound(
  content: GameContent,
  seed: number,
): GameRound<SentenceOrderData> | null {
  const rng = createRng(seed);
  const apt = content.sentences.filter(isOrderSentence);
  const size = roundSize(content, apt.length, ORDER_TARGET_ITEMS);
  if (size === null) return null;

  const wordIds = new Set(content.words.map((w) => w.id));
  const items: GameItem[] = [];
  const sentences: OrderSentence[] = [];
  sample(rng, apt, size).forEach((sentence, index) => {
    const { tokens, punctuation } = splitSentence(sentence.en);
    const answer = tokens.map((token, i) => displayToken(token, i, sentence.pt));
    const blocks = answer.map((text, i) => ({ id: `b${i}`, text }));
    const id = itemId(index, sentence.id);
    const wordId =
      sentence.targetWordId !== null && wordIds.has(sentence.targetWordId)
        ? sentence.targetWordId
        : null;
    items.push({ id, wordId, sentenceId: sentence.id, en: sentence.en, pt: sentence.pt });
    sentences.push({
      itemId: id,
      en: sentence.en,
      pt: sentence.pt,
      punctuation,
      answer,
      blocks: scramble(rng, blocks, answer),
    });
  });

  return { items, data: { sentences, hints: ORDER_HINTS } };
}

// ---------------------------------------------------------------------------------------------
// Montagem (puras, usadas pelo tabuleiro)
// ---------------------------------------------------------------------------------------------

/** Texto dos blocos montados, na ordem da resposta. */
export function answerTexts(sentence: OrderSentence, placed: readonly string[]): string[] {
  const byId = new Map(sentence.blocks.map((b) => [b.id, b.text]));
  return placed.map((id) => byId.get(id) ?? "");
}

/** Ordem certa? (compara textos: blocos iguais são intercambiáveis) */
export function isCorrectOrder(sentence: OrderSentence, placed: readonly string[]): boolean {
  const texts = answerTexts(sentence, placed);
  return texts.length === sentence.answer.length && texts.every((t, i) => t === sentence.answer[i]);
}

/** Posições montadas fora do lugar. */
export function wrongPositions(sentence: OrderSentence, placed: readonly string[]): number[] {
  return answerTexts(sentence, placed).flatMap((t, i) => (t === sentence.answer[i] ? [] : [i]));
}

/**
 * Dica: mantém o maior prefixo certo, devolve ao banco os blocos depois dele e coloca o próximo bloco certo.
 * `null` quando a frase já está completa e certa.
 */
export function applyHint(sentence: OrderSentence, placed: readonly string[]): string[] | null {
  const texts = answerTexts(sentence, placed);
  let prefix = 0;
  while (prefix < texts.length && texts[prefix] === sentence.answer[prefix]) prefix += 1;
  if (prefix >= sentence.answer.length) return null;
  const kept = placed.slice(0, prefix);
  const used = new Set(kept);
  const next = sentence.blocks.find((b) => !used.has(b.id) && b.text === sentence.answer[prefix]);
  return next ? [...kept, next.id] : null;
}

/** Move o bloco da posição `from` uma casa para `delta` (−1/+1) na resposta. */
export function moveBlock(placed: readonly string[], from: number, delta: -1 | 1): string[] {
  const to = from + delta;
  if (from < 0 || from >= placed.length || to < 0 || to >= placed.length) return [...placed];
  const next = [...placed];
  [next[from], next[to]] = [next[to] as string, next[from] as string];
  return next;
}
