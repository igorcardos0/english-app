import { describe, expect, it } from "vitest";

import type { GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import { buildTrueFalseRound, isTrueFalseWord, trueCount } from "./logic";

const norm = (s: string) => s.trim().toLocaleLowerCase("en");

describe("true-false buildRound", () => {
  it.each(FIXTURE_STAGE_KEYS)("builds a valid round for %s", (key) => {
    const content = stageFixture(key, "true-false");
    for (let seed = 0; seed < 15; seed += 1) {
      const round = buildTrueFalseRound(content, seed);
      expect(round).not.toBeNull();
      if (!round) return;
      const { items, data } = round;
      expect(items).toHaveLength(10);
      expect(items.length).toBeLessThanOrEqual(content.words.length);
      expect(new Set(items.map((i) => i.id)).size).toBe(10);
      expect(new Set(items.map((i) => i.wordId)).size).toBe(10);
      const truths = data.statements.filter((s) => s.isTrue).length;
      expect(Math.abs(truths - 5)).toBeLessThanOrEqual(1);
      data.statements.forEach((s, index) => {
        const word = content.words.find((w) => w.id === items[index]?.wordId) as GameWord;
        expect(s.itemId).toBe(items[index]?.id);
        expect(s.en).toBe(word.en);
        expect(s.correctPt).toBe(word.pt);
        if (s.isTrue) expect(s.shownPt).toBe(word.pt);
        else expect(norm(s.shownPt)).not.toBe(norm(word.pt));
      });
    }
  });

  it("is deterministic", () => {
    const content = stageFixture("l5-s12", "true-false");
    expect(buildTrueFalseRound(content, 99)).toEqual(buildTrueFalseRound(content, 99));
  });

  it("uses translations of other stage words for false statements", () => {
    const content = stageFixture("l1-s01", "true-false");
    const stagePt = new Set(content.words.map((w) => w.pt));
    const round = buildTrueFalseRound(content, 1);
    for (const s of round?.data.statements ?? []) expect(stagePt.has(s.shownPt)).toBe(true);
  });

  it("falls back to the word's own distractors and keeps the statement true when nothing is left", () => {
    const base = stageFixture("l1-s01", "true-false");
    // Todas as palavras com a mesma tradução: só os distractorsPt servem para as falsas.
    const same = base.words.map((w) => ({ ...w, pt: "igual" }));
    const round = buildTrueFalseRound({ ...base, words: same }, 2);
    for (const s of round?.data.statements ?? []) {
      if (!s.isTrue) expect(s.shownPt).not.toBe("igual");
    }
    const none = same.map((w) => ({ ...w, distractorsPt: ["igual"] }));
    const allTrue = buildTrueFalseRound({ ...base, words: none }, 2);
    expect(allTrue?.data.statements.every((s) => s.isTrue)).toBe(true);
  });

  it("computes half true (±1)", () => {
    expect(trueCount(10, 0)).toBe(5);
    expect(trueCount(10, 1)).toBe(5);
    expect(trueCount(5, 0)).toBe(2);
    expect(trueCount(5, 1)).toBe(3);
  });

  it("returns null with insufficient content and respects maxItems", () => {
    const content = stageFixture("l3-s06", "true-false");
    expect(buildTrueFalseRound({ ...content, words: content.words.slice(0, 4) }, 1)).toBeNull();
    expect(buildTrueFalseRound({ ...content, maxItems: 5 }, 1)?.items).toHaveLength(5);
    expect(isTrueFalseWord({ en: "a".repeat(25), pt: "b" })).toBe(false);
  });
});
