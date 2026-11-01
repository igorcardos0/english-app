import { describe, expect, it } from "vitest";

import {
  brtDay,
  brtHour,
  goalText,
  homeSubtitle,
  isNewStudent,
  protectorText,
  reviewsTitle,
  stageCardState,
  streakAlert,
} from "./home-state";
import { homeSummarySchema, toHomeSummary, type HomeSummary } from "./schema";
import { NEW_STUDENT_ROW } from "./test-data";

function summary(patch: (row: typeof NEW_STUDENT_ROW) => unknown = (r) => r): HomeSummary {
  const row = structuredClone(NEW_STUDENT_ROW);
  return toHomeSummary(homeSummarySchema.parse(patch(row) ?? row));
}

// 2026-11-01T21:30Z = 18:30 em Brasília; 2026-11-01T15:00Z = 12:00.
const EVENING = new Date("2026-11-01T21:30:00Z");
const NOON = new Date("2026-11-01T15:00:00Z");

describe("home state", () => {
  it("reads the hour and day in Brasília", () => {
    expect(brtHour(EVENING)).toBe(18);
    expect(brtHour(NOON)).toBe(12);
    expect(brtDay(new Date("2026-11-02T02:00:00Z"))).toBe("2026-11-01");
  });

  it("picks the subtitle by state", () => {
    expect(homeSubtitle(summary())).toBe("Comece uma sequência hoje.");
    const playing = summary((r) => {
      r.streak.current = 3;
      r.streak.played_today = true;
      return r;
    });
    expect(homeSubtitle(playing)).toBe("Bom ritmo! Falta pouco para a meta.");
    const pending = summary((r) => {
      r.streak.current = 3;
      return r;
    });
    expect(homeSubtitle(pending)).toBe("Bora manter a sequência?");
    const reached = summary((r) => {
      r.today.goal_reached = true;
      r.streak.current = 1;
      return r;
    });
    expect(homeSubtitle(reached)).toBe("Meta de hoje batida. Mandou bem!");
  });

  it("warns about the streak only from 18:00, when not played, with the freeze variant", () => {
    const risky = summary((r) => {
      r.streak.current = 12;
      return r;
    });
    expect(streakAlert(risky, NOON)).toBeNull();
    expect(streakAlert(risky, EVENING)).toEqual({ kind: "risk", days: 12 });
    const frozen = summary((r) => {
      r.streak.current = 12;
      r.streak.freezes = 2;
      return r;
    });
    expect(streakAlert(frozen, EVENING)).toEqual({ kind: "freeze", freezes: 2 });
    expect(streakAlert(summary(), EVENING)).toBeNull();
    const played = summary((r) => {
      r.streak.current = 12;
      r.streak.played_today = true;
      return r;
    });
    expect(streakAlert(played, EVENING)).toBeNull();
    expect(protectorText(1)).toContain("1 protetor de sequência");
    expect(protectorText(2)).toContain("2 protetores de sequência");
  });

  it("derives the stage card: first access, continue, level done and path done", () => {
    expect(stageCardState(summary())).toEqual({ kind: "first", href: "/estudar/etapa/s1" });
    expect(isNewStudent(summary())).toBe(true);
    const continuing = summary((r) => {
      r.continue.stage_position = 2;
      r.continue.games_completed = 1;
      r.xp.total = 40;
      return r;
    });
    expect(stageCardState(continuing)).toMatchObject({
      kind: "continue",
      level: 1,
      stage: 2,
      done: 1,
      total: 3,
    });
    expect(isNewStudent(continuing)).toBe(false);
    const nextLevel = summary((r) => {
      r.continue.level_position = 2;
      return r;
    });
    expect(stageCardState(nextLevel)).toMatchObject({
      kind: "level-done",
      finishedLevel: 1,
      level: 2,
    });
    const done = summary((r) => ({ ...r, continue: null }));
    expect(stageCardState(done)).toEqual({ kind: "path-done" });
  });

  it("writes the goal and reviews texts", () => {
    expect(goalText(summary())).toBe("Jogue uma partida para começar.");
    expect(goalText(summary((r) => ({ ...r, today: { ...r.today, minutes: 4 } })))).toBe(
      "Mais um pouco e você chega!",
    );
    expect(
      goalText(summary((r) => ({ ...r, today: { ...r.today, minutes: 10, goal_reached: true } }))),
    ).toBe("Meta batida!");
    expect(reviewsTitle(0)).toBe("Nenhuma revisão hoje");
    expect(reviewsTitle(1)).toBe("1 revisão pendente");
    expect(reviewsTitle(3)).toBe("3 revisões pendentes");
  });

  it("rejects an unexpected payload and caps games_completed", () => {
    expect(homeSummarySchema.safeParse({}).success).toBe(false);
    const capped = summary((r) => {
      r.continue.games_completed = 9;
      return r;
    });
    expect(capped.continue?.gamesCompleted).toBe(3);
    const withClass = summary((r) => ({
      ...r,
      class: {
        id: "c",
        name: "Turma X",
        emblem_symbol: "rocket",
        emblem_color: "full",
        week_rank: 2,
        week_xp: 8420,
        members: 3,
      },
    }));
    expect(withClass.class).toEqual({ name: "Turma X", weekRank: 2, weekXp: 8420 });
  });
});
