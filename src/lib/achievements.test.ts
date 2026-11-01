import { readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ACHIEVEMENTS, achievementArt, findAchievement } from "./achievements";

describe("achievements catalog", () => {
  it("has the 10 codes in the database sort_order", () => {
    expect(ACHIEVEMENTS.map((a) => a.code)).toEqual([
      "first-lesson",
      "streak-7-days",
      "streak-30-days",
      "words-100",
      "words-500",
      "perfect-round",
      "class-champion",
      "early-bird",
      "night-owl-mode",
      "fast-talker",
    ]);
  });

  it("has a title and a criterion ending with a period for every entry", () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.title.length).toBeGreaterThan(0);
      expect(a.criterion).toMatch(/\.$/);
    }
  });

  it("finds by code", () => {
    expect(findAchievement("perfect-round")?.title).toBe("Rodada perfeita");
    expect(findAchievement("nope")).toBeUndefined();
  });

  it("points to existing art files for both states", () => {
    const files = new Set(readdirSync(join(process.cwd(), "public/brand/achievements")));
    for (const a of ACHIEVEMENTS) {
      for (const unlocked of [true, false]) {
        const src = achievementArt(a.code, unlocked);
        expect(files.has(src.replace("/brand/achievements/", ""))).toBe(true);
      }
    }
    expect(achievementArt("words-100", true)).toBe("/brand/achievements/words-100-unlocked.svg");
  });

  it("never builds a path from an unknown code", () => {
    expect(achievementArt("../../etc", false)).toBe("/brand/achievements/first-lesson-locked.svg");
  });
});
