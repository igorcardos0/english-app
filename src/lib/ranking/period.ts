/**
 * Texto do período do ranking (ranking-turmas.md › Microcopy), no fuso de Brasília (gamificacao.md: semana
 * segunda 00:00 → domingo 23:59:59; mês corrente; temporada de `settings`). Módulo puro.
 */
const BRT_PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
});

const WEEKDAY: Readonly<Record<string, number>> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export type BrtDate = { year: number; month: number; day: number; isoWeekday: number };

export function brtDate(now: Date): BrtDate {
  const parts = Object.fromEntries(BRT_PARTS.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    isoWeekday: WEEKDAY[parts.weekday ?? "Mon"] ?? 1,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-10-01" → "01/10/2026" (sem passar por `Date`: não desloca o dia pelo fuso). */
export function formatIsoDay(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso;
}

function closing(daysLeft: number, suffix: string): string {
  return daysLeft <= 1 ? "Fecha hoje à meia-noite" : `Fecha em ${daysLeft} dias · ${suffix}`;
}

export type Season = { name: string; start: string; end: string } | null;

/**
 * Semana: "Fecha em {d} dias · segunda, 00:00" ({d} conta o dia de hoje; domingo = "Fecha hoje à meia-noite").
 * Mês: "Fecha em {d} dias · {último dia}/{mês}". Temporada: "{nome}: {início} a {fim}".
 */
export function periodCaption(
  period: "semana" | "mes" | "temporada",
  now: Date,
  season: Season,
): string {
  const today = brtDate(now);
  if (period === "semana") return closing(8 - today.isoWeekday, "segunda, 00:00");
  if (period === "mes") {
    const lastDay = new Date(Date.UTC(today.year, today.month, 0)).getUTCDate();
    return closing(lastDay - today.day + 1, `${pad(lastDay)}/${pad(today.month)}`);
  }
  if (!season) return "Temporada atual";
  return `${season.name}: ${formatIsoDay(season.start)} a ${formatIsoDay(season.end)}`;
}

/** Identificador estável do período corrente (confete do pódio "uma vez por período visto"). */
export function periodKey(
  period: "semana" | "mes" | "temporada",
  now: Date,
  season: Season,
): string {
  const today = brtDate(now);
  if (period === "mes") return `${today.year}-${pad(today.month)}`;
  if (period === "temporada") return `season-${season?.start ?? "atual"}`;
  const monday = new Date(
    Date.UTC(today.year, today.month - 1, today.day - (today.isoWeekday - 1)),
  );
  return `week-${monday.toISOString().slice(0, 10)}`;
}

/** "nesta semana" / "neste mês" / "nesta temporada" (estado vazio). */
export function periodPhrase(period: "semana" | "mes" | "temporada"): string {
  return period === "semana" ? "nesta semana" : period === "mes" ? "neste mês" : "nesta temporada";
}
