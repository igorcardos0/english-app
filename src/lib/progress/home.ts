import "server-only";

import { cache } from "react";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import { homeSummarySchema, toHomeSummary, type HomeSummary } from "./schema";

export type HomeSummaryResult = { ok: true; summary: HomeSummary } | { ok: false };

export type ProfileStats = { wordsLearned: number; stagesCompleted: number };

/**
 * Leitor "server-only" de `get_home_summary()` (Início e Perfil). Memorizado por requisição.
 * JSON validado com Zod; erro ou formato inesperado → `{ ok: false }` (a tela mostra ErrorState, nunca o erro cru).
 * Conta banida (`ACCOUNT_BANNED`) → `handleAccountBanned()` (fora de try/catch: termina com `redirect()`).
 */
export const getHomeSummary = cache(async (): Promise<HomeSummaryResult> => {
  await requireUser();
  let data: unknown;
  let banned = false;
  try {
    const supabase = await createClient();
    const response = await supabase.rpc("get_home_summary");
    if (response.error) {
      banned = isAccountBanned(response.error);
      if (!banned) return { ok: false };
    }
    data = response.data;
  } catch {
    return { ok: false };
  }
  if (banned) await handleAccountBanned();

  const parsed = homeSummarySchema.safeParse(data);
  return parsed.success ? { ok: true, summary: toHomeSummary(parsed.data) } : { ok: false };
});

/** Totais próprios de `user_stats` (RLS: só a própria linha). Sem linha = aluno novo (zeros); erro = `null`. */
export const getProfileStats = cache(async (): Promise<ProfileStats | null> => {
  const user = await requireUser();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("user_stats")
      .select("words_learned, stages_completed")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) return null;
    return { wordsLearned: data?.words_learned ?? 0, stagesCompleted: data?.stages_completed ?? 0 };
  } catch {
    return null;
  }
});

/** Conquistas desbloqueadas do aluno (RLS: só as próprias). Erro = `null`. */
export const getMyAchievements = cache(
  async (): Promise<{ code: string; unlockedAt: string }[] | null> => {
    const user = await requireUser();
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("user_achievements")
        .select("achievement_code, unlocked_at")
        .eq("user_id", user.id);
      if (error || !data) return null;
      return data.map((row) => ({ code: row.achievement_code, unlockedAt: row.unlocked_at }));
    } catch {
      return null;
    }
  },
);
