import { describe, expect, it } from "vitest";

import { createRng } from "@/games/engine/random";
import type { GameContent, GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import {
  applyScrambleHint,
  backspace,
  buildScrambleRound,
  clearSlots,
  initialScrambleState,
  isComplete,
  isCorrect,
  isScrambleWord,
  isTileUsed,
  placeTile,
  scrambleLetters,
  shuffleBank,
  slotLetters,
  typeLetter,
  type ScrambleWord,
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
  mode: "free",
  stageId: "s",
  words,
  sentences: [],
  crossword: null,
  minItems: 4,
  maxItems: 10,
  ...over,
});

describe("word-scramble › buildRound (3 etapas reais)", () => {
  for (const key of FIXTURE_STAGE_KEYS) {
    it(`builds a valid, deterministic round for ${key}`, () => {
      const c = stageFixture(key, "word-scramble");
      for (const seed of [1, 2, 3, 99, 2024]) {
        const r = buildScrambleRound(c, seed)!;
        expect(r.items.length).toBeGreaterThanOrEqual(c.minItems);
        expect(r.items.length).toBeLessThanOrEqual(6);
        expect(new Set(r.items.map((i) => i.id)).size).toBe(r.items.length);
        for (const w of r.data.words) {
          expect(isScrambleWord(w.en)).toBe(true);
          expect(w.bank.join("")).not.toBe(w.answer);
          expect([...w.bank].sort().join("")).toBe(w.answer.split("").sort().join(""));
        }
        expect(buildScrambleRound(c, seed)).toEqual(r);
      }
    });
  }

  it("applies the server aptitude (3–8 letters, ≥ 2 distinct)", () => {
    expect(isScrambleWord("aaa")).toBe(false);
    expect(isScrambleWord("ab")).toBe(false);
    expect(isScrambleWord("abcdefghi")).toBe(false);
    expect(isScrambleWord("traffic light")).toBe(false);
    expect(isScrambleWord("tree")).toBe(true);
  });

  it("returns null with insufficient content and respects maxItems", () => {
    expect(buildScrambleRound(content(["cat", "dog", "zzz"].map((e) => word(e))), 1)).toBeNull();
    const ws = ["cat", "dog", "sun", "map", "pen", "cup", "box", "dog"].map((e, i) =>
      word(e, `i${i}`),
    );
    expect(buildScrambleRound(content(ws, { maxItems: 5 }), 1)?.items).toHaveLength(5);
    expect(buildScrambleRound(content(ws, { maxItems: 3 }), 1)).toBeNull();
  });

  it("never returns the original order, even for nearly uniform words", () => {
    const rng = createRng(5);
    for (const answer of ["AAB", "ABAA", "TREE", "BOOK", "AAAAAAAB"]) {
      for (let i = 0; i < 30; i += 1)
        expect(scrambleLetters(answer, rng).join("")).not.toBe(answer);
    }
  });

  it("falls back to a rotation when shuffling keeps failing", () => {
    const stuck = () => 0.999999; // Fisher–Yates sem troca: sempre a ordem original
    expect(scrambleLetters("ABC", stuck).join("")).toBe("BCA");
  });
});

describe("word-scramble › montagem", () => {
  const w: ScrambleWord = {
    itemId: "dog",
    wordId: "dog",
    answer: "DOG",
    en: "dog",
    pt: "cachorro",
    emoji: null,
    bank: ["G", "O", "D"],
  };

  it("places by tap and by typing, then checks", () => {
    let s = initialScrambleState(w);
    s = placeTile(s, 2); // D
    expect(isTileUsed(s, 2)).toBe(true);
    expect(placeTile(s, 2)).toBe(s);
    expect(placeTile(s, 9)).toBe(s);
    s = typeLetter(w, s, "o");
    expect(typeLetter(w, s, "x")).toBe(s);
    expect(isComplete(s)).toBe(false);
    s = typeLetter(w, s, "G");
    expect(slotLetters(w, s)).toEqual(["D", "O", "G"]);
    expect(isCorrect(w, s)).toBe(true);
    expect(placeTile(s, 0)).toBe(s); // sem casa vazia
  });

  it("backspace and clear return letters; wrong order is not correct", () => {
    let s = initialScrambleState(w);
    expect(backspace(s)).toBe(s);
    s = placeTile(placeTile(placeTile(s, 0), 1), 2); // G O D
    expect(isComplete(s)).toBe(true);
    expect(isCorrect(w, s)).toBe(false);
    s = backspace(s);
    expect(slotLetters(w, s)).toEqual(["G", "O", null]);
    s = clearSlots(s);
    expect(slotLetters(w, s)).toEqual([null, null, null]);
  });

  it("hint fixes the first wrong slot, pulls a letter back from a later slot and is locked", () => {
    let s = placeTile(placeTile(initialScrambleState(w), 0), 2); // G D _
    const h1 = applyScrambleHint(w, s)!;
    expect(h1.letter).toBe("D");
    expect(h1.slot).toBe(0);
    s = h1.state;
    expect(slotLetters(w, s)).toEqual(["D", null, null]);
    expect(clearSlots(s).slots).toEqual(s.slots);
    expect(backspace(s)).toBe(s);
    s = placeTile(s, 0); // D G _
    const h2 = applyScrambleHint(w, s)!;
    expect(slotLetters(w, h2.state)).toEqual(["D", "O", null]);
    s = applyScrambleHint(w, h2.state)!.state;
    expect(isCorrect(w, s)).toBe(true);
    expect(applyScrambleHint(w, s)).toBeNull();
  });

  it("hint takes a letter stuck in a later wrong slot", () => {
    const w2: ScrambleWord = { ...w, itemId: "x", answer: "ABA", en: "aba", bank: ["B", "A", "A"] };
    let s = initialScrambleState(w2);
    s = placeTile(placeTile(placeTile(s, 0), 1), 2); // B A A
    const h = applyScrambleHint(w2, s)!;
    expect(slotLetters(w2, h.state)).toEqual(["A", null, "A"]);
  });

  it("returns null when the needed letter is only in a locked slot", () => {
    const s = {
      ...initialScrambleState(w),
      slots: [null, null, 2] as (number | null)[],
      hinted: [false, false, true],
    };
    expect(applyScrambleHint(w, s)).toBeNull();
  });

  it("shuffle reorders only the letters still in the bank, deterministically", () => {
    const w6: ScrambleWord = { ...w, itemId: "k", answer: "KITCHEN", bank: "NEHCTIK".split("") };
    let s = placeTile(initialScrambleState(w6), 3);
    const a = shuffleBank(w6, s);
    expect(a.order[3]).toBe(3); // a vaga usada fica no lugar
    expect(a.order).not.toEqual(s.order);
    expect([...a.order].sort()).toEqual([...s.order].sort());
    expect(shuffleBank(w6, s)).toEqual(a);
    s = shuffleBank(w6, a);
    expect(s.shuffles).toBe(2);
    const two: ScrambleWord = { ...w, itemId: "ab", answer: "AB", bank: ["B", "A"] };
    for (let i = 0; i < 5; i += 1) {
      const st = { ...initialScrambleState(two), shuffles: i };
      expect(shuffleBank(two, st).order).toEqual([1, 0]);
    }
  });
});
