import { describe, expect, it } from "vitest";

import {
  achievementLabel,
  achievementViews,
  formatUnlockedDate,
  previewRow,
} from "./achievements-view";

const UNLOCKED = [
  { code: "first-lesson", unlockedAt: "2026-11-01T02:30:00Z" }, // 31/10 23:30 em Brasília
  { code: "perfect-round", unlockedAt: "2026-11-12T15:00:00Z" },
  { code: "unknown", unlockedAt: "2026-11-12T15:00:00Z" },
];

describe("achievement views", () => {
  it("merges the catalog with the student's unlocks, ignoring unknown codes", () => {
    const views = achievementViews(UNLOCKED);
    expect(views).toHaveLength(10);
    expect(views.filter((v) => v.unlocked).map((v) => v.code)).toEqual([
      "first-lesson",
      "perfect-round",
    ]);
  });

  it("formats dates in the Brasília time zone", () => {
    expect(formatUnlockedDate("2026-11-01T02:30:00Z")).toBe("31/10/2026");
    expect(formatUnlockedDate(null)).toBe("");
    expect(formatUnlockedDate("garbage")).toBe("");
  });

  it("orders the profile row: most recent unlocked first, then locked", () => {
    const row = previewRow(achievementViews(UNLOCKED));
    expect(row.map((v) => v.code)).toEqual([
      "perfect-round",
      "first-lesson",
      "streak-7-days",
      "streak-30-days",
      "words-100",
    ]);
  });

  it("builds accessible labels that never rely on the art", () => {
    const views = achievementViews(UNLOCKED);
    const perfect = views.find((v) => v.code === "perfect-round");
    const talker = views.find((v) => v.code === "fast-talker");
    expect(achievementLabel(perfect!)).toBe("Rodada perfeita, desbloqueada em 12/11");
    expect(achievementLabel(perfect!, true)).toBe("Rodada perfeita, desbloqueada em 12/11, nova");
    expect(achievementLabel(talker!)).toBe("Bom de papo, bloqueada: envie 50 mensagens no chat");
    expect(achievementLabel({ ...perfect!, unlockedAt: null })).toBe(
      "Rodada perfeita, desbloqueada",
    );
  });
});
