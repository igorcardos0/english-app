// Imagem → palavra — lógica pura (docs/design/ux/jogos/picture-word.md; contrato O2-FE-02 §3).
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

export const PICTURE_TARGET_ITEMS = 6;
export const PICTURE_MAX_EN = 16;
/** Dica "Ver em português": até 3 por partida. */
export const PICTURE_HINTS = 3;

const EMOJI_CODE = /^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$/;

export type Picture = {
  itemId: string;
  emoji: string;
  en: string;
  pt: string;
  options: string[];
  answerIndex: number;
};

export type PictureWordData = { pictures: Picture[]; hints: number };

/** Apta: com emoji (código Twemoji válido) e EN ≤ 16 caracteres. */
export function isPictureWord(word: Pick<GameWord, "en" | "emoji">): boolean {
  return (
    typeof word.emoji === "string" &&
    EMOJI_CODE.test(word.emoji) &&
    word.en.length <= PICTURE_MAX_EN
  );
}

/**
 * Rodada: até 6 palavras com emoji; opções = EN + `distractorsEn` (completadas com outras palavras da etapa).
 * Nunca oferece outra palavra que tenha o mesmo emoji (seria outra resposta certa para a imagem).
 */
export function buildPictureWordRound(
  content: GameContent,
  seed: number,
): GameRound<PictureWordData> | null {
  const rng = createRng(seed);
  const apt = content.words.filter(isPictureWord);
  const size = roundSize(content, apt.length, PICTURE_TARGET_ITEMS);
  if (size === null) return null;

  const items: GameItem[] = [];
  const pictures: Picture[] = [];
  sample(rng, apt, size).forEach((word, index) => {
    const twins = new Set(
      content.words
        .filter((w) => w.id !== word.id && w.emoji === word.emoji)
        .map((w) => norm(w.en)),
    );
    const allowed = (text: string) => !twins.has(norm(text)) && text.length <= PICTURE_MAX_EN;
    const { same, rest } = otherWords(content, word);
    const distractors = pickDistractors(rng, word.en, [
      word.distractorsEn.filter(allowed),
      same.map((w) => w.en).filter(allowed),
      rest.map((w) => w.en).filter(allowed),
    ]);
    const { options, answerIndex } = withAnswer(rng, word.en, distractors);
    const id = itemId(index, word.id);
    items.push({ id, wordId: word.id, sentenceId: null, en: word.en, pt: word.pt });
    pictures.push({
      itemId: id,
      emoji: word.emoji as string,
      en: word.en,
      pt: word.pt,
      options,
      answerIndex,
    });
  });

  return { items, data: { pictures, hints: PICTURE_HINTS } };
}
