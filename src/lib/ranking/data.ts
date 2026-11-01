import "server-only";

import { cache } from "react";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import type { RankingRpcParams } from "./filters";
import type { RankingEntry } from "./format";

export type RankingResult = { ok: true; rows: RankingEntry[] } | { ok: false };

export const RANKING_PAGE = 50;
export const RANKING_MAX = 100;

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(value); // bigint pode vir como texto
  return null;
}

const asText = (value: unknown): string | null => (typeof value === "string" ? value : null);

/** Linha crua de `get_ranking` → DTO. Linha sem id/nome (formato inesperado) é descartada. */
export function toRankingEntry(row: unknown): RankingEntry | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const id = asText(r.entity_id);
  const name = asText(r.name);
  if (!id || name === null) return null;
  const rank = asNumber(r.rank);
  return {
    rank: rank !== null && rank > 0 ? rank : null,
    id,
    name,
    avatarKey: asText(r.avatar_key),
    emblemSymbol: asText(r.emblem_symbol),
    emblemColor: asText(r.emblem_color),
    xp: Math.max(0, asNumber(r.xp) ?? 0),
    members: asNumber(r.members),
    isMe: r.is_me === true,
  };
}

/**
 * `get_ranking(scope, period, mode, limit, myClassOnly)` (SECURITY DEFINER; exclui banidos, nunca devolve
 * `invite_code`). Memorizado por requisição (a Início, a Minha turma e o Ranking pedem combinações repetidas).
 * Conta banida → `handleAccountBanned()`; outro erro → `{ ok: false }` (ErrorState, nunca o erro cru).
 */
export const getRanking = cache(
  async (
    scope: RankingRpcParams["scope"],
    period: RankingRpcParams["period"],
    mode: RankingRpcParams["mode"],
    limit: number = RANKING_PAGE,
    myClassOnly: boolean = false,
  ): Promise<RankingResult> => {
    await requireUser();
    let data: unknown;
    let banned = false;
    try {
      const supabase = await createClient();
      const response = await supabase.rpc("get_ranking", {
        p_scope: scope,
        p_period: period,
        p_mode: mode,
        p_limit: Math.min(Math.max(1, Math.trunc(limit)), RANKING_MAX),
        p_my_class_only: myClassOnly,
      });
      if (response.error) {
        banned = isAccountBanned(response.error);
        if (!banned) return { ok: false };
      }
      data = response.data;
    } catch {
      return { ok: false };
    }
    if (banned) await handleAccountBanned();
    if (!Array.isArray(data)) return { ok: false };
    return {
      ok: true,
      rows: data.map(toRankingEntry).filter((row): row is RankingEntry => row !== null),
    };
  },
);

export type SeasonInfo = { name: string; start: string; end: string } | null;

/** Temporada atual (`settings`: todo autenticado lê; colunas públicas por desenho). */
export const getSeason = cache(async (): Promise<SeasonInfo> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("settings")
      .select("season_name, season_start, season_end")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return null;
    return { name: data.season_name, start: data.season_start, end: data.season_end };
  } catch {
    return null;
  }
});
