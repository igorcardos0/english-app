/**
 * Formatação do admin (contrato §4: datas em America/Sao_Paulo, pt-BR). Módulo puro — servidor e cliente.
 */
export const APP_TIME_ZONE = "America/Sao_Paulo";

const NUMBER = new Intl.NumberFormat("pt-BR");
const DATE = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const SHORT_DATE = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
});
const DATE_TIME = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const SHORT_DATE_TIME = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const TIME = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const ISO_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatNumber(value: number | null | undefined): string {
  return NUMBER.format(typeof value === "number" && Number.isFinite(value) ? value : 0);
}

/** "12/11/2026" (data de calendário `YYYY-MM-DD` é lida como dia local, sem deslocar o fuso). */
export function formatDate(value: string | Date | null | undefined): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-");
    return `${d}/${m}/${y}`;
  }
  const date = toDate(value);
  return date ? DATE.format(date) : "—";
}

/** "12/11" */
export function formatShortDate(value: string | Date | null | undefined): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [, m, d] = value.split("-");
    return `${d}/${m}`;
  }
  const date = toDate(value);
  return date ? SHORT_DATE.format(date) : "—";
}

/** "12/11/2026 14:32" */
export function formatDateTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  return date ? DATE_TIME.format(date).replace(",", "") : "—";
}

/** "12/11 14:32" */
export function formatShortDateTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  return date ? SHORT_DATE_TIME.format(date).replace(",", "") : "—";
}

/** "14:32" */
export function formatTime(value: string | Date | null | undefined): string {
  const date = toDate(value);
  return date ? TIME.format(date) : "—";
}

/** Dia de calendário em Brasília (`YYYY-MM-DD`). */
export function isoDayInSaoPaulo(value: Date = new Date()): string {
  return ISO_DAY.format(value);
}

/** Soma dias a uma data `YYYY-MM-DD` (aritmética em UTC, sem fuso). */
export function addDays(isoDay: string, days: number): string {
  const [y, m, d] = isoDay.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Dias inteiros entre duas datas `YYYY-MM-DD` (b − a). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number) as [number, number, number];
  const [by, bm, bd] = b.split("-").map(Number) as [number, number, number];
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** Semana corrente (segunda..domingo) em Brasília, como `app_period_bounds('week')`. */
export function currentWeekBounds(now: Date = new Date()): { start: string; end: string } {
  const today = isoDayInSaoPaulo(now);
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  const offset = weekday === 0 ? -6 : 1 - weekday;
  const start = addDays(today, offset);
  return { start, end: addDays(start, 6) };
}

/** "há 2 h", "há 5 min", "agora", "há 3 dias". */
export function formatRelative(
  value: string | Date | null | undefined,
  now: Date = new Date(),
): string {
  const date = toDate(value);
  if (!date) return "—";
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}

/** Último acesso em texto curto: "hoje", "ontem", "12/11". */
export function formatLastAccess(value: string | null | undefined, now: Date = new Date()): string {
  const date = toDate(value);
  if (!date) return "nunca";
  const today = isoDayInSaoPaulo(now);
  const day = isoDayInSaoPaulo(date);
  if (day === today) return "hoje";
  if (day === addDays(today, -1)) return "ontem";
  return formatShortDate(date);
}

/** Id curto para alvo removido: "7f3a1c…". */
export function shortId(id: string | null | undefined): string {
  return id ? `${id.slice(0, 6)}…` : "—";
}
