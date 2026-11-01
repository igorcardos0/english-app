import "server-only";

import { cache } from "react";

import type { GameSlug } from "@/games/engine/types";
import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { getSessionUser } from "@/lib/auth/dal";
import { dbErrorCode, translateDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

import {
  DEFAULT_XP_SETTINGS,
  parseDueReviews,
  parseGameTypes,
  parseStageContent,
  parseStudyPath,
  parseXpSettings,
  type DueReviewWord,
  type StageDetail,
  type StudyLevel,
} from "./normalize";
import type { GameTypeInfo, XpSettings } from "./types";

export type { DueReviewWord, StageDetail, StudyLevel, StudyStage } from "./normalize";

const LOAD_FAILED = "Não deu para carregar. Tente de novo.";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * Trilha do aluno (contrato §8): níveis → etapas com estado e jogos compatíveis (slugs).
 * Conta banida → `handleAccountBanned()` (redireciona). Memorizada por requisição.
 */
export const getStudyPath = cache(
  async (): Promise<{ ok: true; levels: StudyLevel[] } | { ok: false; message: string }> => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_study_path");
    if (isAccountBanned(error)) await handleAccountBanned();
    if (error) return { ok: false, message: translateDbError(error) };
    const levels = parseStudyPath(data);
    return levels ? { ok: true, levels } : { ok: false, message: LOAD_FAILED };
  },
);

export type StageContentResult =
  | { ok: true; stage: StageDetail }
  | { ok: false; code: "STAGE_NOT_AVAILABLE" | "ERROR"; message: string };

/** Etapa completa (`get_stage_content`), normalizada para o app. */
export const getStageContent = cache(async (stageId: string): Promise<StageContentResult> => {
  if (!isUuid(stageId)) {
    return { ok: false, code: "STAGE_NOT_AVAILABLE", message: "Esta etapa não está disponível." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_stage_content", { p_stage_id: stageId });
  if (isAccountBanned(error)) await handleAccountBanned();
  if (error) {
    const code = dbErrorCode(error) === "STAGE_NOT_AVAILABLE" ? "STAGE_NOT_AVAILABLE" : "ERROR";
    return { ok: false, code, message: translateDbError(error) };
  }
  const stage = parseStageContent(data);
  return stage ? { ok: true, stage } : { ok: false, code: "ERROR", message: LOAD_FAILED };
});

/** Palavras vencidas da revisão (`due_reviews`, 1..50). */
export const getDueReviews = cache(
  async (
    limit: number,
  ): Promise<{ ok: true; words: DueReviewWord[] } | { ok: false; message: string }> => {
    const safe = Math.min(50, Math.max(1, Math.floor(limit)));
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("due_reviews", { p_limit: safe });
    if (isAccountBanned(error)) await handleAccountBanned();
    if (error) return { ok: false, message: translateDbError(error) };
    const words = parseDueReviews(data);
    return words ? { ok: true, words } : { ok: false, message: LOAD_FAILED };
  },
);

/** Jogos ativos com limites do antifraude (`game_types`). */
export const getGameTypes = cache(async (): Promise<GameTypeInfo[] | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("game_types")
    .select(
      "code, name_pt, min_items, max_items, review_min_items, min_seconds, min_seconds_per_item, uses_sentences, review_allowed, sort_order",
    )
    .eq("active", true)
    .order("sort_order");
  if (error) return null;
  return parseGameTypes(data);
});

export async function getGameType(slug: GameSlug): Promise<GameTypeInfo | null> {
  const types = await getGameTypes();
  return types?.find((t) => t.slug === slug) ?? null;
}

/** Constantes de XP (`settings`), só para o detalhamento exibido. Falha → padrões do banco. */
export const getXpSettings = cache(async (): Promise<XpSettings> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .select("xp_game_base, xp_per_correct, xp_game_cap, xp_perfect_bonus, xp_daily_cap")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return DEFAULT_XP_SETTINGS;
  return parseXpSettings(data);
});

/** Dia do produto (America/Sao_Paulo, gamificacao.md §2) em YYYY-MM-DD. */
export function appToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export type ReviewOverview = {
  /** palavras vencidas (até 50) */
  dueCount: number;
  /** o aluno já estudou alguma palavra (tem word_progress) */
  hasStudied: boolean;
  /** próxima data de revisão futura e quantas vencem nela */
  next: { date: string; count: number } | null;
};

/** Resumo da revisão para /revisao e o card da trilha. */
export const getReviewOverview = cache(
  async (): Promise<{ ok: true; overview: ReviewOverview } | { ok: false; message: string }> => {
    const user = await getSessionUser();
    if (!user) return { ok: false, message: LOAD_FAILED };
    const due = await getDueReviews(50);
    if (!due.ok) return due;
    const supabase = await createClient();
    const today = appToday();
    const { data, error } = await supabase
      .from("word_progress")
      .select("next_review_date")
      .eq("user_id", user.id)
      .gt("next_review_date", today)
      .order("next_review_date")
      .limit(50);
    if (error) return { ok: false, message: translateDbError(error) };
    const upcoming = data ?? [];
    const first = upcoming[0]?.next_review_date;
    return {
      ok: true,
      overview: {
        dueCount: due.words.length,
        hasStudied: due.words.length > 0 || upcoming.length > 0,
        next: first
          ? { date: first, count: upcoming.filter((r) => r.next_review_date === first).length }
          : null,
      },
    };
  },
);

export type StageResultRebuild = {
  xp: number;
  perfectGames: number;
  streakDays: number;
  goal: { minutesToday: number; goalMinutes: number; reached: boolean } | null;
};

/**
 * Reconstrução do "Resultado da etapa" depois de recarregar a página (sem os payloads do sessionStorage):
 * soma das partidas concluídas da etapa (modo stage), sequência e meta de hoje.
 */
export async function getStageResultRebuild(stageId: string): Promise<StageResultRebuild | null> {
  const user = await getSessionUser();
  if (!user || !isUuid(stageId)) return null;
  const supabase = await createClient();
  const today = appToday();
  const [sessions, streak, daily, profile] = await Promise.all([
    supabase
      .from("game_sessions")
      .select("xp_awarded, perfect")
      .eq("user_id", user.id)
      .eq("stage_id", stageId)
      .eq("mode", "stage")
      .eq("status", "completed"),
    supabase.from("streaks").select("current").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("daily_stats")
      .select("active_seconds")
      .eq("user_id", user.id)
      .eq("day", today)
      .maybeSingle(),
    supabase.from("profiles").select("daily_goal_minutes").eq("id", user.id).maybeSingle(),
  ]);
  if (sessions.error) return null;
  const rows = sessions.data ?? [];
  const goalMinutes = profile.data?.daily_goal_minutes ?? null;
  const minutesToday = Math.floor((daily.data?.active_seconds ?? 0) / 60);
  return {
    xp: rows.reduce((sum, r) => sum + (r.xp_awarded ?? 0), 0),
    perfectGames: rows.filter((r) => r.perfect).length,
    streakDays: streak.data?.current ?? 0,
    goal:
      goalMinutes === null
        ? null
        : { minutesToday, goalMinutes, reached: minutesToday >= goalMinutes },
  };
}
