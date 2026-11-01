import { describe, expect, it } from "vitest";

import type { GameContent, GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, reviewFixture, stageFixture } from "@/games/testing/fixtures";

import { buildQuizRound, isQuizWord, QUIZ_BASE_SECONDS } from "./logic";

function norm(s: string) {
  return s.trim().toLocaleLowerCase("en");
}

function expectValidRound(content: GameContent, seed: number) {
  const round = buildQuizRound(content, seed);
  expect(round).not.toBeNull();
  if (!round) return null;
  const { items, data } = round;
  expect(items.length).toBeGreaterThanOrEqual(content.minItems);
  expect(items.length).toBeLessThanOrEqual(content.maxItems);
  expect(items.length).toBeLessThanOrEqual(content.words.length);
  expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  expect(new Set(items.map((i) => i.wordId)).size).toBe(items.length);
  expect(data.questions).toHaveLength(items.length);
  expect(data.baseSeconds).toBe(QUIZ_BASE_SECONDS);

  data.questions.forEach((q, index) => {
    const item = items[index];
    const word = content.words.find((w) => w.id === item?.wordId) as GameWord;
    expect(word).toBeDefined();
    expect(q.itemId).toBe(item?.id);
    expect(q.direction).toBe(index % 2 === 0 ? "en-pt" : "pt-en");
    expect(q.prompt).toBe(q.direction === "en-pt" ? word.en : word.pt);
    const answer = q.direction === "en-pt" ? word.pt : word.en;
    expect(q.options[q.answerIndex]).toBe(answer);
    expect(q.options.length).toBe(4);
    // Distratores nunca iguais à resposta nem repetidos.
    expect(new Set(q.options.map(norm)).size).toBe(q.options.length);
  });
  return round;
}

describe("quick-quiz buildRound", () => {
  it.each(FIXTURE_STAGE_KEYS)("builds a valid 10-question round for %s", (key) => {
    const content = stageFixture(key, "quick-quiz");
    const round = expectValidRound(content, 42);
    expect(round?.items).toHaveLength(10);
  });

  it("is deterministic for the same seed and changes with another seed", () => {
    const content = stageFixture("l1-s01", "quick-quiz");
    expect(buildQuizRound(content, 7)).toEqual(buildQuizRound(content, 7));
    expect(buildQuizRound(content, 7)).not.toEqual(buildQuizRound(content, 8));
  });

  it("prefers translations of other words of the same part of speech", () => {
    const content = stageFixture("l1-s01", "quick-quiz"); // 10 substantivos
    const round = buildQuizRound(content, 3);
    const stagePt = new Set(content.words.map((w) => w.pt));
    const stageEn = new Set(content.words.map((w) => w.en));
    for (const q of round?.data.questions ?? []) {
      const pool = q.direction === "en-pt" ? stagePt : stageEn;
      for (const option of q.options) expect(pool.has(option)).toBe(true);
    }
  });

  it.each([1, 4, 10])("works in review with %i words", (count) => {
    const content = reviewFixture("quick-quiz", count);
    const round = expectValidRound(content, 11);
    expect(round?.items).toHaveLength(count);
  });

  it("uses the word's own distractors in a review with fewer than 4 words", () => {
    const content = reviewFixture("quick-quiz", 1);
    const round = buildQuizRound(content, 5);
    const word = content.words[0] as GameWord;
    const q = round?.data.questions[0];
    const distractors = q?.options.filter((_, i) => i !== q.answerIndex) ?? [];
    expect([...distractors].sort()).toEqual([...word.distractorsPt].sort());
  });

  it("never offers another word with the same translation as a distractor", () => {
    const base = stageFixture("l1-s01", "quick-quiz");
    const [first, second, ...rest] = base.words as GameWord[];
    const twin = { ...(second as GameWord), pt: (first as GameWord).pt };
    const content = { ...base, words: [first as GameWord, twin, ...rest] };
    for (let seed = 0; seed < 20; seed += 1) {
      for (const q of buildQuizRound(content, seed)?.data.questions ?? []) {
        if (q.direction === "pt-en" && q.prompt === (first as GameWord).pt) {
          const correctCount = q.options.filter(
            (o) => o === (first as GameWord).en || o === twin.en,
          ).length;
          expect(correctCount).toBe(1);
        }
      }
    }
  });

  it("returns null with insufficient content", () => {
    const content = stageFixture("l1-s01", "quick-quiz");
    expect(buildQuizRound({ ...content, words: content.words.slice(0, 4) }, 1)).toBeNull();
    expect(buildQuizRound({ ...reviewFixture("quick-quiz", 0) }, 1)).toBeNull();
  });

  it("skips words longer than 24 characters", () => {
    expect(isQuizWord({ en: "a".repeat(25), pt: "x" })).toBe(false);
    expect(isQuizWord({ en: "x", pt: "a".repeat(25) })).toBe(false);
    expect(isQuizWord({ en: "a".repeat(24), pt: "b" })).toBe(true);
    const content = stageFixture("l1-s01", "quick-quiz");
    const words = content.words.map((w, i) => (i < 6 ? { ...w, en: "x".repeat(30) } : w));
    expect(buildQuizRound({ ...content, words }, 1)).toBeNull();
  });

  it("respects maxItems", () => {
    const content = { ...stageFixture("l3-s06", "quick-quiz"), maxItems: 6 };
    expect(buildQuizRound(content, 9)?.items).toHaveLength(6);
  });
});
