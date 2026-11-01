// src/games/type-translation/logic.ts — Digite a tradução (docs/design/ux/jogos/type-translation.md). Puro e determinístico.
import { createRng, sample } from "@/games/engine/random";
import type { GameContent, GameItem, GameRound } from "@/games/engine/types";

export const TYPE_TARGET = 6;
export const TYPE_MIN_APT = 4;
export const TYPE_MAX_HINTS = 3;
/** Tolerância de 1 erro de digitação só a partir deste nº de letras. */
export const TYPO_MIN_LETTERS = 6;

/** Aptidão igual ao servidor (stage_game_compat › type_translation): EN ≤ 20 caracteres. */
export function isTypeTranslationWord(en: string): boolean {
  return en.trim().length > 0 && en.length <= 20;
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

const LEADING_PARTICLE = /^(?:to|an|a|the) (?=\S)/;

/**
 * Normalização da spec: caixa, espaços (começo/fim/repetidos), acentos/diacríticos, apóstrofo curvo/reto,
 * hífen ↔ espaço e partícula/artigo inicial opcional ("to run" = "run", "an apple" = "apple").
 */
export function normalizeAnswer(raw: string): string {
  const base = raw
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[-‐-―_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return base.replace(LEADING_PARTICLE, "");
}

/** Distância de Damerau–Levenshtein restrita (troca, sobra, falta, vizinhas invertidas) — só "≤ 1?" importa. */
export function isOneEditAway(a: string, b: string): boolean {
  if (a === b) return false;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    const diffs: number[] = [];
    for (let i = 0; i < la; i += 1) {
      if (a[i] !== b[i]) {
        diffs.push(i);
        if (diffs.length > 2) return false;
      }
    }
    if (diffs.length === 1) return true; // uma letra trocada
    const [i, j] = diffs as [number, number];
    return j === i + 1 && a[i] === b[j] && a[j] === b[i]; // vizinhas invertidas
  }
  // uma letra sobrando/faltando
  const [shorter, longer] = la < lb ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else {
      if (skipped) return false;
      skipped = true;
      j += 1;
    }
  }
  return true;
}

function letterCount(text: string): number {
  return (text.match(/[a-z]/g) ?? []).length;
}

export type TranslationVerdict = "correct" | "near" | "wrong";

/**
 * Confere a resposta. O banco não tem accepted_answers: só o `en` normalizado vale.
 * Quase certo (1 erro) só com 6+ letras e nunca se a resposta for outra palavra da etapa.
 */
export function checkTranslation(
  input: string,
  answerEn: string,
  otherAnswers: readonly string[],
): TranslationVerdict {
  const given = normalizeAnswer(input);
  const target = normalizeAnswer(answerEn);
  if (given.length === 0) return "wrong";
  if (given === target) return "correct";
  if (letterCount(target) < TYPO_MIN_LETTERS) return "wrong";
  if (otherAnswers.some((other) => other !== target && other === given)) return "wrong";
  return isOneEditAway(given, target) ? "near" : "wrong";
}

export type TypeWord = {
  itemId: string;
  wordId: string;
  en: string;
  pt: string;
  partOfSpeech: string;
  emoji: string | null;
};

export type TypeTranslationData = {
  words: readonly TypeWord[];
  /** `en` normalizado de TODAS as palavras do conteúdo (bloqueia "quase" que vira outra palavra). */
  otherAnswers: readonly string[];
};

export function buildTypeTranslationRound(
  content: GameContent,
  seed: number,
): GameRound<TypeTranslationData> | null {
  const seen = new Set<string>();
  const apt = content.words.filter((word) => {
    if (!isTypeTranslationWord(word.en)) return false;
    const key = normalizeAnswer(word.en);
    if (key.length === 0 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const minimum = Math.max(TYPE_MIN_APT, content.minItems);
  const count = Math.min(TYPE_TARGET, apt.length, content.maxItems);
  if (count < minimum) return null;

  const chosen = sample(createRng(seed), apt, count);
  const words: TypeWord[] = chosen.map((word) => ({
    itemId: word.id,
    wordId: word.id,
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
  const otherAnswers = [...new Set(content.words.map((word) => normalizeAnswer(word.en)))];
  return { items, data: { words, otherAnswers } };
}

/** Prefixo fixo da dica: a 1ª letra da palavra (em minúscula, como o aluno digitaria). */
export function hintPrefix(en: string): string {
  return (en.trim()[0] ?? "").toLowerCase();
}

/** Mantém o prefixo da dica no começo do campo (não dá para apagá-lo). */
export function withPrefix(value: string, prefix: string): string {
  if (!prefix) return value;
  return value.toLowerCase().startsWith(prefix) ? value : prefix + value;
}

/** Soletra para o anúncio do "quase": "k-i-t-c-h-e-n". */
export function spell(en: string): string {
  return en.split("").join("-");
}
