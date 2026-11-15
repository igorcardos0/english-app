import { REASON_MAX, REASON_MIN } from "./labels";

/**
 * Validação do "Motivo" no cliente (mesmas faixas do schema do servidor). Módulo puro, sem Zod.
 * `optional`: vazio (ou só espaços) é válido — RPCs com `p_reason` default null; com texto, vale a mesma faixa.
 */
export function reasonError(
  text: string,
  max: number = REASON_MAX,
  optional: boolean = false,
): string | null {
  const length = text.trim().length;
  if (length === 0) return optional ? null : "Escreva o motivo.";
  if (length < REASON_MIN) return `Use pelo menos ${REASON_MIN} caracteres.`;
  if (length > max) return `Use no máximo ${max} caracteres.`;
  return null;
}
