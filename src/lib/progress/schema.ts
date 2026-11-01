import { z } from "@/lib/zod";

/**
 * Formato de `get_home_summary()` (supabase/migrations/20261029120600_functions_game.sql). Módulo puro.
 * Só os campos que o app usa são validados; o resto é ignorado (o banco pode crescer sem quebrar a tela).
 */
const count = z.number().int().nonnegative();

export const homeSummarySchema = z.object({
  profile: z.object({
    display_name: z.string(),
    daily_goal_minutes: z.number().int().positive(),
  }),
  streak: z.object({
    current: count,
    longest: count,
    freezes: count,
    played_today: z.boolean(),
    at_risk: z.boolean(),
  }),
  today: z.object({
    xp: count,
    minutes: count,
    goal_minutes: z.number().int().positive(),
    goal_reached: z.boolean(),
  }),
  xp: z.object({
    total: count,
    level: z.number().int().positive(),
    level_xp_start: count,
    next_level_xp: count,
    xp_to_next: z.number().int(),
  }),
  continue: z
    .object({
      level_id: z.string(),
      level_position: z.number().int().positive(),
      level_title: z.string(),
      stage_id: z.string(),
      stage_position: z.number().int().positive(),
      stage_title: z.string(),
      games_completed: count,
      games_required: z.number().int().positive(),
    })
    .nullable(),
  reviews_due: count,
  class: z
    .object({
      name: z.string(),
      emblem_symbol: z.string(),
      emblem_color: z.string(),
      week_rank: z.number().int().positive().nullable(),
      week_xp: count,
    })
    .nullable(),
  achievements: z.array(z.object({ code: z.string(), unlocked_at: z.string() })),
});

export type HomeSummaryRow = z.infer<typeof homeSummarySchema>;

/** Resumo da home em camelCase (o que as telas consomem). */
export type HomeSummary = {
  displayName: string;
  streak: {
    current: number;
    longest: number;
    freezes: number;
    playedToday: boolean;
    atRisk: boolean;
  };
  today: { minutes: number; goalMinutes: number; goalReached: boolean };
  xp: { total: number; level: number };
  continue: {
    levelPosition: number;
    levelTitle: string;
    stageId: string;
    stagePosition: number;
    stageTitle: string;
    gamesCompleted: number;
    gamesRequired: number;
  } | null;
  reviewsDue: number;
  class: { name: string; weekRank: number | null; weekXp: number } | null;
  achievements: { code: string; unlockedAt: string }[];
};

export function toHomeSummary(row: HomeSummaryRow): HomeSummary {
  const next = row.continue;
  return {
    displayName: row.profile.display_name,
    streak: {
      current: row.streak.current,
      longest: row.streak.longest,
      freezes: row.streak.freezes,
      playedToday: row.streak.played_today,
      atRisk: row.streak.at_risk,
    },
    today: {
      minutes: row.today.minutes,
      goalMinutes: row.today.goal_minutes,
      goalReached: row.today.goal_reached,
    },
    xp: { total: row.xp.total, level: row.xp.level },
    continue: next
      ? {
          levelPosition: next.level_position,
          levelTitle: next.level_title,
          stageId: next.stage_id,
          stagePosition: next.stage_position,
          stageTitle: next.stage_title,
          gamesCompleted: Math.min(next.games_completed, next.games_required),
          gamesRequired: next.games_required,
        }
      : null,
    reviewsDue: row.reviews_due,
    class: row.class
      ? { name: row.class.name, weekRank: row.class.week_rank, weekXp: row.class.week_xp }
      : null,
    achievements: row.achievements.map((a) => ({ code: a.code, unlockedAt: a.unlocked_at })),
  };
}
