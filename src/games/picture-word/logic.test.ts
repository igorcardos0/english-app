import { describe, expect, it } from "vitest";

import type { GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import { buildPictureWordRound, isPictureWord, PICTURE_HINTS } from "./logic";

const norm = (s: string) => s.trim().toLocaleLowerCase("en");

describe("picture-word buildRound", () => {
  it.each(FIXTURE_STAGE_KEYS)("builds a valid round for %s", (key) => {
    const content = stageFixture(key, "picture-word");
    const apt = content.words.filter(isPictureWord).length;
    for (let seed = 0; seed < 10; seed += 1) {
      const round = buildPictureWordRound(content, seed);
      expect(round).not.toBeNull();
      if (!round) return;
      expect(round.items).toHaveLength(Math.min(6, apt));
      expect(round.items.length).toBeGreaterThanOrEqual(content.minItems);
      expect(round.data.hints).toBe(PICTURE_HINTS);
      round.data.pictures.forEach((p, index) => {
        const word = content.words.find((w) => w.id === round.items[index]?.wordId) as GameWord;
        expect(p.emoji).toBe(word.emoji);
        expect(p.options[p.answerIndex]).toBe(word.en);
        expect(p.options).toHaveLength(4);
        expect(new Set(p.options.map(norm)).size).toBe(4);
      });
    }
  });

  it("is deterministic", () => {
    const content = stageFixture("l1-s01", "picture-word");
    expect(buildPictureWordRound(content, 3)).toEqual(buildPictureWordRound(content, 3));
  });

  it("never offers another word with the same emoji", () => {
    const base = stageFixture("l1-s01", "picture-word");
    const [bread, water, ...rest] = base.words as GameWord[];
    const twin = { ...(water as GameWord), emoji: (bread as GameWord).emoji };
    const breadWithTwin = { ...(bread as GameWord), distractorsEn: [twin.en, "cake", "pasta"] };
    const content = { ...base, words: [breadWithTwin, twin, ...rest] };
    for (let seed = 0; seed < 20; seed += 1) {
      for (const p of buildPictureWordRound(content, seed)?.data.pictures ?? []) {
        if (p.en === breadWithTwin.en) expect(p.options).not.toContain(twin.en);
        if (p.en === twin.en) expect(p.options).not.toContain(breadWithTwin.en);
      }
    }
  });

  it("requires a valid emoji and a short English word", () => {
    expect(isPictureWord({ en: "apple", emoji: null })).toBe(false);
    expect(isPictureWord({ en: "apple", emoji: "../x" })).toBe(false);
    expect(isPictureWord({ en: "a".repeat(17), emoji: "1f34e" })).toBe(false);
    expect(isPictureWord({ en: "apple", emoji: "1f34e" })).toBe(true);
    const content = stageFixture("l3-s06", "picture-word"); // 4 com emoji
    const words = content.words.map((w, i) => (i === 0 ? { ...w, emoji: null } : w));
    const fewer = content.words.filter(isPictureWord).length;
    const result = buildPictureWordRound({ ...content, words }, 1);
    if (fewer - (isPictureWord(content.words[0] as GameWord) ? 1 : 0) < 4)
      expect(result).toBeNull();
    expect(
      buildPictureWordRound({ ...content, words: words.map((w) => ({ ...w, emoji: null })) }, 1),
    ).toBeNull();
  });
});
