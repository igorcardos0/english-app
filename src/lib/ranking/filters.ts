/**
 * Filtros do ranking na URL (ranking-turmas.md › Ranking): `?aba=pessoas|turmas&periodo=semana|mes|temporada&modo=soma|media`.
 * Módulo puro (sem Zod): roda no servidor (página) e no cliente (SegmentedControl). Valor fora da lista → padrão.
 */
export const RANKING_TABS = ["pessoas", "turmas"] as const;
export const RANKING_PERIODS = ["semana", "mes", "temporada"] as const;
export const RANKING_MODES = ["soma", "media"] as const;

export type RankingTab = (typeof RANKING_TABS)[number];
export type RankingPeriod = (typeof RANKING_PERIODS)[number];
export type RankingMode = (typeof RANKING_MODES)[number];

export type RankingFilters = { tab: RankingTab; period: RankingPeriod; mode: RankingMode };

export const DEFAULT_RANKING_FILTERS: RankingFilters = Object.freeze({
  tab: "pessoas",
  period: "semana",
  mode: "soma",
});

export const TAB_LABELS: Readonly<Record<RankingTab, string>> = {
  pessoas: "Pessoas",
  turmas: "Turmas",
};
export const PERIOD_LABELS: Readonly<Record<RankingPeriod, string>> = {
  semana: "Semana",
  mes: "Mês",
  temporada: "Temporada",
};
export const MODE_LABELS: Readonly<Record<RankingMode, string>> = {
  soma: "Soma de XP da turma",
  media: "Média por aluno",
};

type SearchParamValue = string | string[] | undefined;

function pick<T extends string>(raw: SearchParamValue, allowed: readonly T[], fallback: T): T {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/** URL → filtros válidos. O modo só vale na aba Turmas (Pessoas é sempre soma). */
export function parseRankingFilters(
  params: Readonly<Record<string, SearchParamValue>>,
): RankingFilters {
  const tab = pick(params.aba, RANKING_TABS, DEFAULT_RANKING_FILTERS.tab);
  const period = pick(params.periodo, RANKING_PERIODS, DEFAULT_RANKING_FILTERS.period);
  const mode =
    tab === "turmas" ? pick(params.modo, RANKING_MODES, DEFAULT_RANKING_FILTERS.mode) : "soma";
  return { tab, period, mode };
}

export type RankingRpcParams = {
  scope: "people" | "classes";
  period: "week" | "month" | "season";
  mode: "sum" | "avg";
};

/** Parâmetros de `get_ranking(p_scope, p_period, p_mode, …)`. */
export function toRankingRpc(filters: RankingFilters): RankingRpcParams {
  const period =
    filters.period === "semana" ? "week" : filters.period === "mes" ? "month" : "season";
  if (filters.tab === "pessoas") return { scope: "people", period, mode: "sum" };
  return { scope: "classes", period, mode: filters.mode === "media" ? "avg" : "sum" };
}

/** `/ranking?…` com os filtros (sem `modo` na aba Pessoas). */
export function rankingHref(filters: RankingFilters, patch: Partial<RankingFilters> = {}): string {
  const next = { ...filters, ...patch };
  const params = new URLSearchParams({ aba: next.tab, periodo: next.period });
  if (next.tab === "turmas") params.set("modo", next.mode);
  return `/ranking?${params.toString()}`;
}

/** Anúncio `polite` ao trocar filtro (ranking-turmas.md › Acessibilidade). */
export function rankingAnnouncement(filters: RankingFilters, myRank: number | null): string {
  const parts: string[] = [
    filters.tab === "pessoas" ? "Ranking de pessoas" : "Ranking de turmas",
    PERIOD_LABELS[filters.period].toLowerCase(),
  ];
  if (filters.tab === "turmas") {
    parts.push(filters.mode === "soma" ? "soma de XP" : "média por aluno");
  }
  const sentence = `${parts.join(", ")}.`;
  if (!myRank) return sentence;
  const who = filters.tab === "pessoas" ? "Você está" : "Sua turma está";
  return `${sentence} ${who} em ${myRank}º.`;
}
