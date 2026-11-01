import "server-only";

import { createClient } from "@/lib/supabase/server";

export type Supabase = Awaited<ReturnType<typeof createClient>>;

export type ProfileName = { id: string; displayName: string; avatarKey: string; role: string };

/** Nomes e avatares por id (admin lê todos os `profiles`). Ids ausentes = conta removida. */
export async function loadProfileNames(
  supabase: Supabase,
  ids: readonly (string | null | undefined)[],
): Promise<Map<string, ProfileName>> {
  const unique = [...new Set(ids.filter((id): id is string => typeof id === "string"))];
  const map = new Map<string, ProfileName>();
  for (let index = 0; index < unique.length; index += 100) {
    const chunk = unique.slice(index, index + 100);
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_key, role")
      .in("id", chunk);
    for (const row of data ?? []) {
      map.set(row.id, {
        id: row.id,
        displayName: row.display_name,
        avatarKey: row.avatar_key,
        role: row.role,
      });
    }
  }
  return map;
}

/** XP somado por aluno num intervalo de dias (`daily_stats`; admin lê todas as linhas). */
export async function loadXpByUser(
  supabase: Supabase,
  userIds: readonly string[],
  start: string,
  end: string,
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  for (let index = 0; index < userIds.length; index += 100) {
    const chunk = userIds.slice(index, index + 100);
    if (chunk.length === 0) continue;
    const { data } = await supabase
      .from("daily_stats")
      .select("user_id, xp")
      .in("user_id", chunk)
      .gte("day", start)
      .lte("day", end);
    for (const row of data ?? []) map.set(row.user_id, (map.get(row.user_id) ?? 0) + row.xp);
  }
  return map;
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
