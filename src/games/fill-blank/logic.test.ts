import { describe, expect, it } from "vitest";

import type { GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import { buildFillBlankRound, findWord, isFillWord, isRightOption } from "./logic";

const norm = (s: string) => s.trim().toLocaleLowerCase("en");

describe("fill-blank", () => {
  it("matches the word once, with word boundaries and ignoring case", () => {
    expect(findWord("Maybe it will rain tomorrow.", "maybe")).toHaveLength(1);
    expect(findWord("The cat sat on the category.", "cat")).toHaveLength(1);
    expect(findWord("Stop at the red traffic light.", "traffic light")).toHaveLength(1);
    expect(findWord("Turn right. Right now.", "right")).toHaveLength(2);
    expect(findWord("anything", "")).toHaveLength(0);
    expect(findWord("a (b) c", "(b)")).toHaveLength(1);
    expect(isFillWord({ en: "right", exampleEn: "Turn right. Right now." })).toBe(false);
    expect(isFillWord({ en: "cat", exampleEn: `${"x".repeat(80)} cat` })).toBe(false);
  });

  it.each(FIXTURE_STAGE_KEYS)("builds a valid 5-sentence round for %s", (key) => {
    const content = stageFixture(key, "fill-blank");
    for (let seed = 0; seed < 10; seed += 1) {
      const round = buildFillBlankRound(content, seed);
      expect(round).not.toBeNull();
      if (!round) return;
      expect(round.items).toHaveLength(5);
      expect(new Set(round.items.map((i) => i.id)).size).toBe(5);
      round.data.sentences.forEach((s, index) => {
        const word = content.words.find((w) => w.id === round.items[index]?.wordId) as GameWord;
        expect(s.en).toBe(word.exampleEn);
        expect(s.pt).toBe(word.examplePt);
        expect(`${s.before}${s.answerText}${s.after}`).toBe(word.exampleEn);
        expect(norm(s.answerText)).toBe(norm(word.en));
        expect(s.options[s.answerIndex]).toBe(word.en);
        expect(s.options).toHaveLength(4);
        expect(new Set(s.options.map(norm)).size).toBe(4);
        expect(isRightOption(s, s.answerIndex)).toBe(true);
        expect(s.options.filter((_, i) => isRightOption(s, i))).toHaveLength(1);
      });
    }
  });

  it("is deterministic", () => {
    const content = stageFixture("l3-s06", "fill-blank");
    expect(buildFillBlankRound(content, 5)).toEqual(buildFillBlankRound(content, 5));
  });

  it("never offers a distractor that also fits the sentence and completes with stage words", () => {
    const base = stageFixture("l1-s01", "fill-blank");
    const words = base.words.map((w) =>
      w.en === "milk" ? { ...w, distractorsEn: ["milk", "warm", "Cats"] } : w,
    );
    for (let seed = 0; seed < 20; seed += 1) {
      const round = buildFillBlankRound({ ...base, words }, seed);
      for (const s of round?.data.sentences ?? []) {
        if (s.answerText !== "milk") continue;
        expect(s.options).not.toContain("warm");
        expect(s.options).not.toContain("Cats");
        expect(s.options).toHaveLength(4);
      }
    }
  });

  it("returns null with fewer than 3 apt words and respects maxItems", () => {
    const content = stageFixture("l5-s12", "fill-blank");
    const broken = content.words.map((w, i) => (i < 8 ? { ...w, exampleEn: "No match here." } : w));
    expect(buildFillBlankRound({ ...content, words: broken }, 1)).toBeNull();
    expect(buildFillBlankRound({ ...content, maxItems: 3 }, 1)?.items).toHaveLength(3);
    expect(
      isRightOption({ ...buildFillBlankRound(content, 1)!.data.sentences[0]!, options: [] }, 0),
    ).toBe(false);
  });
});
