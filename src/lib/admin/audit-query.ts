/**
 * Filtros e cursor da Auditoria (auditoria.md; contrato §4: paginação por cursor `created_at desc, id desc`).
 * Módulo puro: a página (servidor) lê a URL com estas funções e o formulário de filtros (cliente) monta a URL.
 */
import { addDays, isoDayInSaoPaulo } from "./format";
import { isAuditTargetGroup, isKnownAuditAction, type AuditTargetGroup } from "./labels";

export const AUDIT_PAGE_SIZE = 25;

export const AUDIT_PERIODS = [
  { value: "tudo", label: "Todo o período" },
  { value: "hoje", label: "Hoje" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "personalizado", label: "Personalizado" },
] as const;

export type AuditPeriod = (typeof AUDIT_PERIODS)[number]["value"];

export type AuditCursor = { createdAt: string; id: number };

export type AuditFilters = {
  period: AuditPeriod;
  /** `YYYY-MM-DD` (só com período personalizado). */
  from: string | null;
  to: string | null;
  action: string | null;
  actorId: string | null;
  target: AuditTargetGroup | null;
  /** `audit_log.target_id` exato ("Ver na auditoria" a partir de um detalhe). */
  targetId: string | null;
  cursor: AuditCursor | null;
};

type RawParams = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const TARGET_ID = /^[0-9a-z:-]{1,80}$/i;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isValidDay(value: string | undefined): value is string {
  if (!value || !ISO_DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string | null {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(text)) return null;
  try {
    const padded = text.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodeAuditCursor(cursor: AuditCursor): string {
  return toBase64Url(`${cursor.createdAt}~${cursor.id}`);
}

/** Cursor opaco da URL → `{ createdAt, id }`; qualquer coisa fora do formato vira `null` (1ª página). */
export function decodeAuditCursor(value: string | null | undefined): AuditCursor | null {
  if (!value) return null;
  const text = fromBase64Url(value);
  if (!text) return null;
  const [createdAt, rawId, ...rest] = text.split("~");
  if (rest.length > 0 || !createdAt || !rawId || !ISO_TIMESTAMP.test(createdAt)) return null;
  if (!/^\d{1,18}$/.test(rawId)) return null;
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? { createdAt, id } : null;
}

export function parseAuditFilters(params: RawParams): AuditFilters {
  const rawPeriod = first(params.periodo);
  const period: AuditPeriod = AUDIT_PERIODS.some((p) => p.value === rawPeriod)
    ? (rawPeriod as AuditPeriod)
    : "tudo";
  const from = first(params.de);
  const to = first(params.ate);
  const action = first(params.acao);
  const actor = first(params.admin);
  const target = first(params.alvo);
  const targetId = first(params.alvoId);
  return {
    period,
    from: period === "personalizado" && isValidDay(from) ? from : null,
    to: period === "personalizado" && isValidDay(to) ? to : null,
    action: action && isKnownAuditAction(action) ? action : null,
    actorId: actor && UUID.test(actor) ? actor.toLowerCase() : null,
    target: isAuditTargetGroup(target) ? target : null,
    targetId: targetId && TARGET_ID.test(targetId) ? targetId.toLowerCase() : null,
    cursor: decodeAuditCursor(first(params.depois)),
  };
}

/** Início (inclusive) e fim (exclusive) do período, em ISO com o fuso de Brasília (UTC−3, sem horário de verão). */
export function auditPeriodRange(
  filters: Pick<AuditFilters, "period" | "from" | "to">,
  now: Date = new Date(),
): { since: string | null; until: string | null } {
  const today = isoDayInSaoPaulo(now);
  const startOf = (day: string) => `${day}T00:00:00-03:00`;
  switch (filters.period) {
    case "hoje":
      return { since: startOf(today), until: null };
    case "7d":
      return { since: startOf(addDays(today, -6)), until: null };
    case "30d":
      return { since: startOf(addDays(today, -29)), until: null };
    case "personalizado":
      return {
        since: filters.from ? startOf(filters.from) : null,
        until: filters.to ? startOf(addDays(filters.to, 1)) : null,
      };
    default:
      return { since: null, until: null };
  }
}

/** Quantos filtros (além do cursor) estão ativos — "Filtros ({n})". */
export function activeAuditFilterCount(filters: AuditFilters): number {
  return [
    filters.period !== "tudo",
    filters.action !== null,
    filters.actorId !== null,
    filters.target !== null,
    filters.targetId !== null,
  ].filter(Boolean).length;
}

/** Monta a query string a partir dos filtros (sem o cursor, salvo `cursor` informado). */
export function auditSearch(filters: AuditFilters, cursor?: AuditCursor | null): string {
  const search = new URLSearchParams();
  if (filters.period !== "tudo") search.set("periodo", filters.period);
  if (filters.period === "personalizado") {
    if (filters.from) search.set("de", filters.from);
    if (filters.to) search.set("ate", filters.to);
  }
  if (filters.action) search.set("acao", filters.action);
  if (filters.actorId) search.set("admin", filters.actorId);
  if (filters.target) search.set("alvo", filters.target);
  if (filters.targetId) search.set("alvoId", filters.targetId);
  if (cursor) search.set("depois", encodeAuditCursor(cursor));
  const text = search.toString();
  return text ? `?${text}` : "";
}

/**
 * Filtro PostgREST `or` para "depois do cursor" em `created_at desc, id desc`:
 * `created_at < c OR (created_at = c AND id < i)`. Valores entre aspas (o `+` do fuso e o `:` ficam literais).
 */
export function auditCursorFilter(cursor: AuditCursor): string {
  const at = `"${cursor.createdAt}"`;
  return `created_at.lt.${at},and(created_at.eq.${at},id.lt.${cursor.id})`;
}
