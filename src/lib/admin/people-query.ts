/**
 * Busca, filtros e paginação de Admin › Pessoas (pessoas.md; README › AdminToolbar/AdminTable). Módulo puro.
 *
 * `admin_list_users` só busca por texto (≤ 100 por chamada). Turma/Status/Papel são aplicados aqui, sobre as
 * páginas lidas (até PEOPLE_SCAN_LIMIT pessoas) — limitação registrada como pendência para o lead-dados.
 */
import { personStatus, type PersonStatus } from "./labels";

export const PEOPLE_PAGE_SIZE = 25;
export const PEOPLE_RPC_PAGE = 100;
/** Teto da varredura em memória (~volume do PLANO: 1.000 alunos). */
export const PEOPLE_SCAN_LIMIT = 2000;
export const SEARCH_MAX = 100;

export type PeopleClassFilter = { kind: "all" } | { kind: "none" } | { kind: "class"; id: string };

export type PeopleFilters = {
  q: string;
  classFilter: PeopleClassFilter;
  status: PersonStatus | null;
  role: "student" | "admin" | null;
  page: number;
};

export type PersonRow = {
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
  banned: boolean;
  xp_total: number;
  current_streak: number;
  last_active_date: string | null;
};

type RawParams = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parsePeopleFilters(params: RawParams): PeopleFilters {
  const q = (first(params.q) ?? "").trim().slice(0, SEARCH_MAX);
  const turma = first(params.turma);
  const status = first(params.status);
  const papel = first(params.papel);
  const page = Number.parseInt(first(params.pagina) ?? "1", 10);
  return {
    q,
    classFilter:
      turma === "sem"
        ? { kind: "none" }
        : turma && UUID.test(turma)
          ? { kind: "class", id: turma.toLowerCase() }
          : { kind: "all" },
    status:
      status === "ativa"
        ? "active"
        : status === "suspensa"
          ? "suspended"
          : status === "banida"
            ? "banned"
            : null,
    role: papel === "aluno" ? "student" : papel === "admin" ? "admin" : null,
    page: Number.isFinite(page) && page >= 1 && page <= 1000 ? page : 1,
  };
}

const STATUS_PARAM: Record<PersonStatus, string> = {
  active: "ativa",
  suspended: "suspensa",
  banned: "banida",
};

export function peopleSearch(filters: PeopleFilters, page = filters.page): string {
  const search = new URLSearchParams();
  if (filters.q) search.set("q", filters.q);
  if (filters.classFilter.kind === "none") search.set("turma", "sem");
  if (filters.classFilter.kind === "class") search.set("turma", filters.classFilter.id);
  if (filters.status) search.set("status", STATUS_PARAM[filters.status]);
  if (filters.role) search.set("papel", filters.role === "student" ? "aluno" : "admin");
  if (page > 1) search.set("pagina", String(page));
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function activePeopleFilterCount(filters: PeopleFilters): number {
  return [
    filters.classFilter.kind !== "all",
    filters.status !== null,
    filters.role !== null,
  ].filter(Boolean).length;
}

export function matchesPeopleFilters(row: PersonRow, filters: PeopleFilters): boolean {
  if (filters.classFilter.kind === "none" && row.class_id !== null) return false;
  if (filters.classFilter.kind === "class" && row.class_id !== filters.classFilter.id) return false;
  if (filters.status && personStatus(row) !== filters.status) return false;
  if (filters.role && row.role !== filters.role) return false;
  return true;
}

/** Ordenação padrão da spec: último acesso (desc); nunca acessou vai para o fim. */
export function sortByLastAccess(rows: readonly PersonRow[]): PersonRow[] {
  return [...rows].sort((a, b) => {
    const ta = a.last_sign_in_at ? Date.parse(a.last_sign_in_at) : -Infinity;
    const tb = b.last_sign_in_at ? Date.parse(b.last_sign_in_at) : -Infinity;
    if (ta !== tb) return tb - ta;
    return a.display_name.localeCompare(b.display_name, "pt-BR");
  });
}

export function paginate<T>(
  rows: readonly T[],
  page: number,
  size = PEOPLE_PAGE_SIZE,
): { items: T[]; page: number; pageCount: number; total: number } {
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pageCount);
  return {
    items: rows.slice((current - 1) * size, current * size),
    page: current,
    pageCount,
    total,
  };
}
