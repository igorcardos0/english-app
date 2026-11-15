import "server-only";

import { createClient } from "@/lib/supabase/server";

import { currentWeekBounds } from "../format";
import {
  activePeopleFilterCount,
  PEOPLE_PAGE_SIZE,
  type PeopleFilters,
  type PeopleOrder,
  type PersonRow,
} from "../people-query";
import { loadXpByUser, type Supabase } from "./shared";

/** `ordem` da URL → `p_order` de `admin_list_users`. */
const RPC_ORDER: Record<PeopleOrder, "last_sign_in" | "display_name" | "created_at"> = {
  last_access: "last_sign_in",
  name: "display_name",
  created: "created_at",
};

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

/**
 * Argumentos de `admin_list_users` para a lista: busca só quando há termo; turma OU "sem turma" (nunca os dois —
 * a RPC recusa com INVALID_ARGUMENT); filtros e ordem aplicados no banco.
 */
function listArgs(filters: PeopleFilters, limit: number, offset: number) {
  const { classFilter } = filters;
  return {
    ...(filters.q ? { p_search: filters.q } : {}),
    p_limit: limit,
    p_offset: offset,
    ...(filters.role ? { p_role: filters.role } : {}),
    ...(filters.status ? { p_status: filters.status } : {}),
    ...(classFilter.kind === "class"
      ? { p_class_id: classFilter.id }
      : classFilter.kind === "none"
        ? { p_no_class: true }
        : {}),
    p_order: RPC_ORDER[filters.order ?? "last_access"],
  };
}

/**
 * Uma chamada de `admin_list_users`: linhas + `total_count` da 1ª linha (bigint → number; 0 linhas = sem total).
 * Sem `total_count` legível, o total mínimo conhecido (offset + linhas) evita NaN na paginação.
 */
async function fetchPeople(
  supabase: Supabase,
  args: ReturnType<typeof listArgs>,
): Promise<{ rows: PersonRow[]; total: number | null } | null> {
  const { data, error } = await supabase.rpc("admin_list_users", args);
  if (error) return null;
  const raw = data ?? [];
  const first = raw[0];
  if (!first) return { rows: [], total: null };
  const total = Number(first.total_count);
  return {
    rows: raw.map(toPersonRow),
    total: Number.isFinite(total) && total >= 0 ? total : args.p_offset + raw.length,
  };
}

export type PeoplePage = {
  items: (PersonRow & { weekXp: number })[];
  page: number;
  pageCount: number;
  total: number;
  /** Banco sem nenhuma pessoa (vazio "real", não de busca/filtro). */
  emptyDatabase: boolean;
};

/**
 * Uma página de Admin › Pessoas: 1 chamada a `admin_list_users`. Página além do fim (0 linhas e página > 1): 1
 * chamada para descobrir o total e 1 para a última página — no máximo 3 no total, sem laço.
 */
export async function listPeople(filters: PeopleFilters): Promise<PeoplePage | null> {
  const supabase = await createClient();
  let page = filters.page;
  let result = await fetchPeople(
    supabase,
    listArgs(filters, PEOPLE_PAGE_SIZE, (page - 1) * PEOPLE_PAGE_SIZE),
  );
  if (!result) return null;
  let total = result.total ?? 0;

  if (result.rows.length === 0 && page > 1) {
    const probe = await fetchPeople(supabase, listArgs(filters, 1, 0));
    if (!probe) return null;
    total = probe.total ?? 0;
    page = Math.max(1, Math.ceil(total / PEOPLE_PAGE_SIZE));
    if (total > 0) {
      result = await fetchPeople(
        supabase,
        listArgs(filters, PEOPLE_PAGE_SIZE, (page - 1) * PEOPLE_PAGE_SIZE),
      );
      if (!result) return null;
      if (result.total !== null) total = result.total;
    } else {
      result = { rows: [], total: 0 };
    }
  }

  const week = currentWeekBounds();
  const xp = await loadXpByUser(
    supabase,
    result.rows.map((row) => row.id),
    week.start,
    week.end,
  );
  return {
    items: result.rows.map((row) => ({ ...row, weekXp: xp.get(row.id) ?? 0 })),
    page,
    pageCount: Math.max(1, Math.ceil(total / PEOPLE_PAGE_SIZE)),
    total,
    emptyDatabase: total === 0 && filters.q === "" && activePeopleFilterCount(filters) === 0,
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

/**
 * Linha de `admin_list_users` de uma pessoa: 1 chamada com o UUID completo como busca (igualdade no banco).
 * Confere o id devolvido antes de usar.
 */
async function findPersonRow(supabase: Supabase, id: string): Promise<PersonRow | null | "error"> {
  const { data, error } = await supabase.rpc("admin_list_users", { p_search: id, p_limit: 1 });
  if (error) return "error";
  const row = data?.[0];
  return row && row.id.toLowerCase() === id.toLowerCase() ? toPersonRow(row) : null;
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
