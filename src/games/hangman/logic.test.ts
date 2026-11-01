import { describe, expect, it } from "vitest";

import type { GameContent, GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import {
  applyHangmanHint,
  buildHangmanRound,
  guessLetter,
  HANGMAN_ENERGY,
  initialHangmanState,
  isHangmanWord,
  keyStateOf,
  maskedAnswer,
  maskedLabel,
  partOfSpeechPt,
  type HangmanWord,
} from "./logic";

function word(en: string, id = en): GameWord {
  return {
    id,
    key: en,
    en,
    pt: `pt-${en}`,
    partOfSpeech: "noun",
    emoji: null,
    exampleEn: "",
    examplePt: "",
    distractorsEn: [],
    distractorsPt: [],
    crosswordClue: "",
  };
}

function content(words: GameWord[], over: Partial<GameContent> = {}): GameContent {
  return {
    mode: "stage",
    stageId: "s",
    words,
    sentences: [],
    crossword: null,
    minItems: 3,
    maxItems: 10,
    ...over,
  };
}

describe("hangman › buildRound (3 etapas reais)", () => {
  for (const key of FIXTURE_STAGE_KEYS) {
    it(`builds a valid, deterministic round for ${key}`, () => {
      const c = stageFixture(key, "hangman");
      const round = buildHangmanRound(c, 42);
      expect(round).not.toBeNull();
      const r = round!;
      expect(r.items.length).toBeGreaterThanOrEqual(c.minItems);
      expect(r.items.length).toBeLessThanOrEqual(Math.min(6, c.maxItems));
      expect(new Set(r.items.map((i) => i.id)).size).toBe(r.items.length);
      const ids = new Set(c.words.map((w) => w.id));
      for (const item of r.items) expect(ids.has(item.wordId!)).toBe(true);
      for (const w of r.data.words) {
        expect(isHangmanWord(w.en)).toBe(true);
        expect(w.answer).toBe(w.en.toUpperCase());
      }
      expect(buildHangmanRound(c, 42)).toEqual(r);
      expect(buildHangmanRound(c, 43)).not.toEqual(r);
    });
  }

  it("excludes words with spaces/hyphens and outside 3–10 letters", () => {
    expect(isHangmanWord("traffic light")).toBe(false);
    expect(isHangmanWord("ice-cream")).toBe(false);
    expect(isHangmanWord("go")).toBe(false);
    expect(isHangmanWord("abcdefghijk")).toBe(false);
    expect(isHangmanWord("Kitchen")).toBe(true);
  });

  it("returns null with fewer than 4 apt words and uses the 4–5 available", () => {
    expect(
      buildHangmanRound(content([word("cat"), word("dog"), word("sun"), word("a b")]), 1),
    ).toBeNull();
    const five = buildHangmanRound(
      content(["cat", "dog", "sun", "map", "pen"].map((e) => word(e))),
      1,
    );
    expect(five?.items).toHaveLength(5);
  });

  it("respects maxItems and dedupes equal answers", () => {
    const ws = ["cat", "dog", "sun", "map", "pen", "cup", "box", "Cat"].map((e, i) =>
      word(e, `id${i}`),
    );
    expect(buildHangmanRound(content(ws, { maxItems: 4 }), 7)?.items).toHaveLength(4);
    const dup = ["cat", "Cat", "CAT", "dog", "sun"].map((e, i) => word(e, `d${i}`));
    expect(buildHangmanRound(content(dup), 7)).toBeNull();
    expect(buildHangmanRound(content(ws, { maxItems: 3 }), 7)).toBeNull();
  });
});

describe("hangman › jogada", () => {
  const w: HangmanWord = {
    itemId: "i",
    wordId: "i",
    answer: "KITTEN",
    en: "kitten",
    pt: "gatinho",
    partOfSpeech: "noun",
    emoji: null,
  };

  it("reveals all positions on a hit and wins when complete", () => {
    let s = initialHangmanState();
    const hit = guessLetter(w, s, "t");
    expect(hit.result).toBe("hit");
    expect(hit.positions).toEqual([2, 3]);
    s = hit.state;
    expect(maskedAnswer(w, s)).toEqual([null, null, "T", "T", null, null]);
    expect(maskedLabel(maskedAnswer(w, s))).toBe(
      "Palavra de 6 letras: vazia, vazia, T, T, vazia, vazia",
    );
    for (const l of ["K", "I", "E"]) s = guessLetter(w, s, l).state;
    expect(s.status).toBe("playing");
    s = guessLetter(w, s, "N").state;
    expect(s.status).toBe("won");
    expect(s.energy).toBe(HANGMAN_ENERGY);
    expect(guessLetter(w, s, "Z").result).toBe("ignored");
  });

  it("spends energy on misses, ignores repeats and invalid keys, loses at 0", () => {
    let s = initialHangmanState();
    const miss = guessLetter(w, s, "Z");
    expect(miss.result).toBe("miss");
    expect(miss.state.energy).toBe(5);
    s = miss.state;
    expect(guessLetter(w, s, "z").result).toBe("repeat");
    expect(guessLetter(w, s, "1").result).toBe("ignored");
    expect(keyStateOf(w, s, "Z")).toBe("used-wrong");
    expect(keyStateOf(w, s, "A")).toBe("default");
    for (const l of ["A", "B", "C", "D"]) s = guessLetter(w, s, l).state;
    expect(s.energy).toBe(1);
    s = guessLetter(w, s, "F").state;
    expect(s.energy).toBe(0);
    expect(s.status).toBe("lost");
  });

  it("hint reveals the first hidden letter without spending energy", () => {
    let s = guessLetter(w, initialHangmanState(), "K").state;
    expect(keyStateOf(w, s, "K")).toBe("used-correct");
    const hint = applyHangmanHint(w, s)!;
    expect(hint.letter).toBe("I");
    expect(hint.positions).toEqual([1]);
    expect(hint.state.energy).toBe(HANGMAN_ENERGY);
    expect(hint.state.hinted).toEqual(["I"]);
    s = hint.state;
    for (const l of ["T", "E"]) s = guessLetter(w, s, l).state;
    const last = applyHangmanHint(w, s)!;
    expect(last.state.status).toBe("won");
    expect(applyHangmanHint(w, last.state)).toBeNull();
  });

  it("translates the part of speech", () => {
    expect(partOfSpeechPt("noun")).toBe("substantivo");
    expect(partOfSpeechPt("phrase")).toBe("expressão");
    expect(partOfSpeechPt("other")).toBe("other");
  });
});
