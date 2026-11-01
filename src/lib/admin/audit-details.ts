/**
 * `audit_log.details` → linhas chave/valor em TEXTO para o detalhe expansível (auditoria.md). Módulo puro.
 * Nunca HTML: cada valor vira string; objetos aninhados viram JSON compacto truncado.
 */
import { AUDIT_DETAIL_KEY_LABELS } from "./labels";

export type DetailLine = { label: string; before?: string; after?: string; value?: string };

const MAX_VALUE = 200;

export function detailValueText(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string")
    return value.length > MAX_VALUE ? `${value.slice(0, MAX_VALUE)}…` : value;
  if (typeof value === "boolean") return value ? "sim" : "não";
  if (typeof value === "number") return String(value);
  const json = JSON.stringify(value);
  return json.length > MAX_VALUE ? `${json.slice(0, MAX_VALUE)}…` : json;
}

function label(key: string): string {
  return AUDIT_DETAIL_KEY_LABELS[key] ?? key;
}

/** Motivo/nota da entrada (coluna "Motivo"), quando houver. */
export function auditReason(details: Record<string, unknown>): string | null {
  const value = details.reason ?? details.note;
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

export function auditDetailLines(details: Record<string, unknown>): DetailLine[] {
  const lines: DetailLine[] = [];
  for (const [key, value] of Object.entries(details)) {
    if (key === "changes" && value && typeof value === "object" && !Array.isArray(value)) {
      for (const [field, pair] of Object.entries(value as Record<string, unknown>)) {
        if (Array.isArray(pair) && pair.length === 2) {
          lines.push({
            label: label(field),
            before: detailValueText(pair[0]),
            after: detailValueText(pair[1]),
          });
        } else {
          lines.push({ label: label(field), value: detailValueText(pair) });
        }
      }
      continue;
    }
    if (key === "from" && "to" in details) {
      lines.push({
        label: "Mudança",
        before: detailValueText(value),
        after: detailValueText(details.to),
      });
      continue;
    }
    if (key === "to" && "from" in details) continue;
    lines.push({ label: label(key), value: detailValueText(value) });
  }
  return lines;
}
