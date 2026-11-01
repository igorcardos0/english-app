// Regras puras de conteúdo: norm() (§8.1), palavra inteira, aptidão por jogo (§7) e cobertura por etapa.
// As regras de aptidão são as MESMAS de public.stage_game_compat (migration 20261101120000_content_games.sql), caractere por
// caractere; a V21 (--db-parity) confere a igualdade no banco depois do import.

import type { GameTypeRow, Sentence, Word } from "./types.ts";

/** Os 12 jogos (game_types.code, D-A13), na ordem de game_types.sort_order da migration. */
export const GAME_CODES = [
  "memory",
  "word_search",
  "hangman",
  "scramble",
  "match_pairs",
  "quick_quiz",
  "fill_blank",
  "picture_word",
  "crossword",
  "sentence_order",
  "true_false",
  "type_translation",
] as const;

export type GameCode = (typeof GAME_CODES)[number];
export type AptCounts = Record<GameCode, number>;

/** LETRAS (§7): só A–Z/a–z, sem espaço, hífen, apóstrofo ou ponto. */
export const LETTERS = /^[A-Za-z]+$/;

/** L(x) = nº de pontos de código (= char_length do Postgres). */
export function cpLength(s: string): number {
  return Array.from(s).length;
}

/** norm() da §8.1: NFKD, sem diacríticos, minúsculas, trim e espaços colapsados. Para comparações de igualdade. */
export function norm(s: string): string {
  return s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/gu, " ");
}

/** Escapa metacaracteres de regex (válido com e sem a flag `u`; `-` fora de classe é literal e não é escapado). */
export function escapeRegExp(s: string): string {
  return s.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
}

/**
 * Nº de ocorrências de `term` em `text` como palavra inteira, sem diferenciar maiúsculas:
 * `(?<![A-Za-z])` + escape(term) + `(?![A-Za-z])`, flag `i` — mesma regex do regexp_count(…, 1, 'i') do SQL.
 */
export function countWholeWord(text: string, term: string): number {
  if (term === "") return 0;
  const re = new RegExp(`(?<![A-Za-z])${escapeRegExp(term)}(?![A-Za-z])`, "gi");
  let n = 0;
  while (re.exec(text) !== null) n++;
  return n;
}

/** `term` aparece em `text` como palavra inteira depois de norm() nos dois (V10). Fronteira = letra ou dígito Unicode. */
export function containsWholeWordNorm(text: string, term: string): boolean {
  const t = norm(term);
  if (t === "") return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(t)}(?![\\p{L}\\p{N}])`, "u").test(
    norm(text),
  );
}

/** Blocos de Ordene a frase: `en` sem UM `.`/`?`/`!` final, separado por espaço simples. */
export function sentenceBlocks(en: string): string[] {
  return en.replace(/[.?!]$/, "").split(" ");
}

type WordGame = Exclude<GameCode, "match_pairs" | "crossword" | "sentence_order">;

/** Aptidão de UMA palavra nos jogos de regra por item (match_pairs, crossword e sentence_order são por etapa). */
export function isWordApt(
  game: WordGame,
  w: Pick<Word, "en" | "pt" | "emoji" | "example_en">,
): boolean {
  const len = cpLength(w.en);
  const ptLen = cpLength(w.pt);
  switch (game) {
    case "memory":
      return len <= 12 && ptLen <= 12;
    case "word_search":
      return LETTERS.test(w.en) && len >= 3 && len <= 7;
    case "hangman":
      return LETTERS.test(w.en) && len >= 3 && len <= 10;
    case "scramble":
      return LETTERS.test(w.en) && len >= 3 && len <= 8 && new Set(w.en.toLowerCase()).size >= 2;
    case "quick_quiz":
    case "true_false":
      return len <= 24 && ptLen <= 24;
    case "fill_blank":
      return cpLength(w.example_en) <= 80 && countWholeWord(w.example_en, w.en) === 1;
    case "picture_word":
      return w.emoji !== null && len <= 16;
    case "type_translation":
      return len <= 20;
  }
}

/** Palavra candidata às cruzadas e ao caça-palavras (LETRAS, 3..7). */
export function isGridWord(en: string): boolean {
  return LETTERS.test(en) && cpLength(en) >= 3 && cpLength(en) <= 7;
}

export function isSentenceApt(s: Pick<Sentence, "en">): boolean {
  const blocks = sentenceBlocks(s.en).length;
  return cpLength(s.en) <= 60 && blocks >= 3 && blocks <= 8;
}

/** apt por jogo de uma etapa (só itens publicados; no pacote, todos são). `crosswordWords` = nº de palavras do layout (0 sem layout). */
export function stageAptitude(
  words: ReadonlyArray<Pick<Word, "en" | "pt" | "emoji" | "example_en">>,
  sentences: ReadonlyArray<Pick<Sentence, "en">>,
  crosswordWords: number,
): AptCounts {
  const count = (game: WordGame): number => words.filter((w) => isWordApt(game, w)).length;
  const pairs = new Set(
    words
      .filter((w) => cpLength(w.en) <= 16 && cpLength(w.pt) <= 16)
      .map((w) => w.pt.toLowerCase()),
  );
  return {
    memory: count("memory"),
    word_search: count("word_search"),
    hangman: count("hangman"),
    scramble: count("scramble"),
    match_pairs: pairs.size,
    quick_quiz: count("quick_quiz"),
    fill_blank: count("fill_blank"),
    picture_word: count("picture_word"),
    crossword: crosswordWords,
    sentence_order: sentences.filter((s) => isSentenceApt(s)).length,
    true_false: count("true_false"),
    type_translation: count("type_translation"),
  };
}

export interface Compatibility {
  /** Jogos ativos com apt >= min_apt, na ordem de sort_order. */
  compatible: string[];
  /** Jogos ativos com apt < min_apt, na ordem de sort_order. */
  incompatible: string[];
}

/** compatible = apt >= min_apt, só para jogos ativos de public.game_types. */
export function compatibility(
  apt: AptCounts,
  gameTypes: ReadonlyArray<GameTypeRow>,
): Compatibility {
  const out: Compatibility = { compatible: [], incompatible: [] };
  const active = [...gameTypes].filter((g) => g.active).sort((a, b) => a.sort_order - b.sort_order);
  for (const g of active) {
    const value = (apt as Record<string, number | undefined>)[g.code];
    if (value === undefined) {
      throw new Error(
        `jogo "${g.code}" de public.game_types sem regra de aptidão em content/lib/rules.ts`,
      );
    }
    (value >= g.min_apt ? out.compatible : out.incompatible).push(g.code);
  }
  return out;
}
