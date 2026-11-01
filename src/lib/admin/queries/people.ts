import "server-only";

import { createClient } from "@/lib/supabase/server";

import { currentWeekBounds } from "../format";
import {
  matchesPeopleFilters,
  paginate,
  PEOPLE_RPC_PAGE,
  PEOPLE_SCAN_LIMIT,
  sortByLastAccess,
  type PeopleFilters,
  type PersonRow,
} from "../people-query";
import { loadXpByUser, type Supabase } from "./shared";

function toPersonRow(row: {
  id: string;
  email: string | null;
  display_name: string;
  avatar_key: string;
  role: "student" | "admin";
  class_id: string | null;
  class_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  suspended_until: string | null;
  banned: boolean | null;
  xp_total: number | null;
  current_streak: number | null;
  last_active_date: string | null;
}): PersonRow {
  return {
    id: row.id,
    email: row.email ?? null,
    display_name: row.display_name,
    avatar_key: row.avatar_key,
    role: row.role === "admin" ? "admin" : "student",
    class_id: row.class_id ?? null,
    class_name: row.class_name ?? null,
    created_at: row.created_at,
    last_sign_in_at: row.last_sign_in_at ?? null,
    suspended_until: row.suspended_until ?? null,
    banned: row.banned === true,
    xp_total: row.xp_total ?? 0,
    current_streak: row.current_streak ?? 0,
    last_active_date: row.last_active_date ?? null,
  };
}

/** Varre `admin_list_users` (páginas de 100) até o teto. `truncated` = havia mais que o teto. */
async function scanPeople(
  supabase: Supabase,
  search: string,
): Promise<{ rows: PersonRow[]; truncated: boolean } | { error: true }> {
  const rows: PersonRow[] = [];
  for (let offset = 0; offset < PEOPLE_SCAN_LIMIT; offset += PEOPLE_RPC_PAGE) {
    const { data, error } = await supabase.rpc("admin_list_users", {
      ...(search ? { p_search: search } : {}),
      p_limit: PEOPLE_RPC_PAGE,
      p_offset: offset,
    });
    if (error) return { error: true };
    const page = (data ?? []).map(toPersonRow);
    rows.push(...page);
    if (page.length < PEOPLE_RPC_PAGE) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

export type PeoplePage = {
  items: (PersonRow & { weekXp: number })[];
  page: number;
  pageCount: number;
  total: number;
  truncated: boolean;
  /** Banco sem nenhuma pessoa (vazio "real", não de filtro). */
  emptyDatabase: boolean;
};

export async function listPeople(filters: PeopleFilters): Promise<PeoplePage | null> {
  const supabase = await createClient();
  const scanned = await scanPeople(supabase, filters.q);
  if ("error" in scanned) return null;
  const filtered = sortByLastAccess(
    scanned.rows.filter((row) => matchesPeopleFilters(row, filters)),
  );
  const page = paginate(filtered, filters.page);
  const week = currentWeekBounds();
  const xp = await loadXpByUser(
    supabase,
    page.items.map((row) => row.id),
    week.start,
    week.end,
  );
  return {
    ...page,
    items: page.items.map((row) => ({ ...row, weekXp: xp.get(row.id) ?? 0 })),
    truncated: scanned.truncated,
    emptyDatabase: scanned.rows.length === 0 && filters.q === "",
  };
}

export type PersonDetail = {
  person: PersonRow;
  level: number;
  stats: { xpTotal: number; wordsLearned: number; streak: number; weekXp: number };
  trail: { level: number; stage: number } | null;
  history: {
    id: number;
    action: string;
    details: Record<string, unknown>;
    createdAt: string;
    actorId: string | null;
  }[];
};

/** Nível para um XP total (mesma fórmula do banco: XP do nível L = 50 × (L−1) × L). */
export function levelForXp(xp: number): number {
  let level = 1;
  while (50 * level * (level + 1) <= xp) level += 1;
  return level;
}

/** Linha de `admin_list_users` de uma pessoa: busca pelo nome (1 chamada) e, sem achar, varre. */
async function findPersonRow(supabase: Supabase, id: string): Promise<PersonRow | null | "error"> {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", id)
    .maybeSingle();
  if (error) return "error";
  if (!profile) return null;
  const byName = await scanPeople(supabase, profile.display_name);
  if ("error" in byName) return "error";
  const hit = byName.rows.find((row) => row.id === id);
  if (hit) return hit;
  const all = await scanPeople(supabase, "");
  if ("error" in all) return "error";
  return all.rows.find((row) => row.id === id) ?? null;
}

export async function getPersonDetail(id: string): Promise<PersonDetail | null | "error"> {
  const supabase = await createClient();
  const person = await findPersonRow(supabase, id);
  if (person === null || person === "error") return person;

  const week = currentWeekBounds();
  const [stats, progress, history, weekXp] = await Promise.all([
    supabase.from("user_stats").select("xp_total, words_learned").eq("user_id", id).maybeSingle(),
    supabase
      .from("stage_progress")
      .select("stage_id, updated_at")
      .eq("user_id", id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("audit_log")
      .select("id, action, details, created_at, actor_id")
      .eq("target_type", "user")
      .eq("target_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(5),
    loadXpByUser(supabase, [id], week.start, week.end),
  ]);

  let trail: PersonDetail["trail"] = null;
  if (progress.data?.stage_id) {
    const { data: stage } = await supabase
      .from("stages")
      .select("position, level_id")
      .eq("id", progress.data.stage_id)
      .maybeSingle();
    if (stage) {
      const { data: level } = await supabase
        .from("levels")
        .select("position")
        .eq("id", stage.level_id)
        .maybeSingle();
      if (level) trail = { level: level.position, stage: stage.position };
    }
  }

  const xpTotal = stats.data?.xp_total ?? person.xp_total;
  return {
    person,
    level: levelForXp(xpTotal),
    stats: {
      xpTotal,
      wordsLearned: stats.data?.words_learned ?? 0,
      streak: person.current_streak,
      weekXp: weekXp.get(id) ?? 0,
    },
    trail,
    history: (history.data ?? []).map((row) => ({
      id: row.id,
      action: row.action,
      details:
        row.details && typeof row.details === "object" && !Array.isArray(row.details)
          ? (row.details as Record<string, unknown>)
          : {},
      createdAt: row.created_at,
      actorId: row.actor_id,
    })),
  };
}

/** Turmas para os Selects (Mover de turma, filtro). `invite_code` não é lido aqui. */
export async function listClassOptions(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("classes").select("id, name").order("name");
  return (data ?? []).map((row) => ({ id: row.id, name: row.name }));
}
