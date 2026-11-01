import { describe, expect, it } from "vitest";

import type { GameContent, GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import {
  buildTypeTranslationRound,
  checkTranslation,
  hintPrefix,
  isOneEditAway,
  isTypeTranslationWord,
  normalizeAnswer,
  partOfSpeechPt,
  spell,
  withPrefix,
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

const content = (words: GameWord[], over: Partial<GameContent> = {}): GameContent => ({
  mode: "stage",
  stageId: "s",
  words,
  sentences: [],
  crossword: null,
  minItems: 4,
  maxItems: 10,
  ...over,
});

describe("type-translation › buildRound (3 etapas reais)", () => {
  for (const key of FIXTURE_STAGE_KEYS) {
    it(`builds a valid, deterministic round for ${key}`, () => {
      const c = stageFixture(key, "type-translation");
      const r = buildTypeTranslationRound(c, 11)!;
      expect(r.items).toHaveLength(6);
      expect(new Set(r.items.map((i) => i.id)).size).toBe(6);
      for (const w of r.data.words) expect(isTypeTranslationWord(w.en)).toBe(true);
      expect(r.data.otherAnswers).toContain(normalizeAnswer(c.words[0]!.en));
      expect(buildTypeTranslationRound(c, 11)).toEqual(r);
      for (const w of r.data.words) {
        expect(checkTranslation(w.en, w.en, r.data.otherAnswers)).toBe("correct");
      }
    });
  }

  it("accepts multi-word answers up to 20 characters", () => {
    expect(isTypeTranslationWord("traffic light")).toBe(true);
    expect(isTypeTranslationWord("a".repeat(21))).toBe(false);
    expect(isTypeTranslationWord("   ")).toBe(false);
  });

  it("returns null with insufficient content and respects maxItems", () => {
    expect(buildTypeTranslationRound(content(["a", "b", "c"].map((e) => word(e))), 1)).toBeNull();
    const dup = ["cat", "Cat", "the cat", "dog", "sun"].map((e, i) => word(e, `d${i}`));
    expect(buildTypeTranslationRound(content(dup), 1)).toBeNull();
    const ws = ["cat", "dog", "sun", "map", "pen", "cup", "box"].map((e) => word(e));
    expect(buildTypeTranslationRound(content(ws, { maxItems: 4 }), 1)?.items).toHaveLength(4);
  });
});

describe("type-translation › tolerância", () => {
  it("normalizes case, spaces, accents, apostrophes, hyphens and leading particles", () => {
    expect(normalizeAnswer("  Kitchen  ")).toBe("kitchen");
    expect(normalizeAnswer("café")).toBe("cafe");
    expect(normalizeAnswer("don’t")).toBe("don't");
    expect(normalizeAnswer("ice-cream")).toBe("ice cream");
    expect(normalizeAnswer("traffic   light")).toBe("traffic light");
    expect(normalizeAnswer("to run")).toBe("run");
    expect(normalizeAnswer("an apple")).toBe("apple");
    expect(normalizeAnswer("The end")).toBe("end");
    expect(normalizeAnswer("today")).toBe("today");
    expect(normalizeAnswer("to")).toBe("to");
  });

  it("accepts exact answers after normalization", () => {
    expect(checkTranslation("KITCHEN ", "kitchen", [])).toBe("correct");
    expect(checkTranslation("to turn", "turn", [])).toBe("correct");
    expect(checkTranslation("Traffic-Light", "traffic light", [])).toBe("correct");
    expect(checkTranslation("", "kitchen", [])).toBe("wrong");
  });

  it("allows one typo only with 6+ letters", () => {
    expect(checkTranslation("kitchn", "kitchen", [])).toBe("near"); // falta
    expect(checkTranslation("kitcehn", "kitchen", [])).toBe("near"); // vizinhas invertidas
    expect(checkTranslation("kitchem", "kitchen", [])).toBe("near"); // trocada
    expect(checkTranslation("kitchenn", "kitchen", [])).toBe("near"); // sobrando
    expect(checkTranslation("kitxhem", "kitchen", [])).toBe("wrong"); // 2 erros
    expect(checkTranslation("cut", "cat", [])).toBe("wrong");
    expect(checkTranslation("chese", "cheese", [])).toBe("near");
    expect(checkTranslation("mlik", "milk", [])).toBe("wrong");
  });

  it("never accepts a typo that becomes another word of the stage", () => {
    const others = ["corner", "corned", "cross"].map(normalizeAnswer);
    expect(checkTranslation("corned", "corner", others)).toBe("wrong");
    expect(checkTranslation("cornet", "corner", others)).toBe("near");
  });

  it("computes the one-edit distance", () => {
    expect(isOneEditAway("abc", "abc")).toBe(false);
    expect(isOneEditAway("abc", "abcde")).toBe(false);
    expect(isOneEditAway("abcd", "abdc")).toBe(true);
    expect(isOneEditAway("abcd", "acbe")).toBe(false);
    expect(isOneEditAway("abcd", "badc")).toBe(false);
    expect(isOneEditAway("abcd", "xbcy")).toBe(false);
    expect(isOneEditAway("abc", "axbc")).toBe(true);
    expect(isOneEditAway("abc", "xxbc")).toBe(false);
    expect(isOneEditAway("abcd", "abd")).toBe(true);
    expect(isOneEditAway("abcd", "xbd")).toBe(false);
  });

  it("hint prefix, spelling and part of speech", () => {
    expect(hintPrefix("Kitchen")).toBe("k");
    expect(hintPrefix("")).toBe("");
    expect(withPrefix("itchen", "k")).toBe("kitchen");
    expect(withPrefix("Kit", "k")).toBe("Kit");
    expect(withPrefix("abc", "")).toBe("abc");
    expect(spell("dog")).toBe("d-o-g");
    expect(partOfSpeechPt("verb")).toBe("verbo");
    expect(partOfSpeechPt("xyz")).toBe("xyz");
  });
});
