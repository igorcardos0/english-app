import { z } from "@/lib/zod";

/**
 * Código de convite de turma `AAAA-9A9` (ex.: RAIO-7K2) — mesmo formato do CHECK `classes_invite_code_format`
 * e da normalização de `join_class_by_code` (maiúsculas, sem espaços/pontuação, hífen depois de 4). Módulo puro.
 */
export const CLASS_CODE_PATTERN = /^[A-Z]{4}-[0-9][A-Z][0-9]$/;
/** "RAIO-7K2" = 8 caracteres com o hífen. */
export const CLASS_CODE_LENGTH = 8;

export const CLASS_CODE_MESSAGES = Object.freeze({
  required: "Digite o código da turma.",
  format: "O código tem 4 letras, um hífen e 3 caracteres, como RAIO-7K2.",
});

/** Normaliza o que a pessoa digitou ou colou: "raio 7k2" → "RAIO-7K2"; o hífen entra sozinho após 4 caracteres. */
export function normalizeClassCode(raw: string): string {
  const compact = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, CLASS_CODE_LENGTH - 1);
  return compact.length > 4 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
}

/** Código normalizado e válido, ou `null` (para `?codigo=` da URL — nunca ecoar valor inválido). */
export function parseClassCode(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 32) return null;
  const code = normalizeClassCode(raw);
  return CLASS_CODE_PATTERN.test(code) ? code : null;
}

export const classCodeSchema = z
  .string({ error: CLASS_CODE_MESSAGES.required })
  .max(32, { error: CLASS_CODE_MESSAGES.format, abort: true })
  .transform(normalizeClassCode)
  .pipe(
    z
      .string()
      .min(1, { error: CLASS_CODE_MESSAGES.required, abort: true })
      .regex(CLASS_CODE_PATTERN, { error: CLASS_CODE_MESSAGES.format }),
  );

export const joinClassSchema = z.strictObject({ code: classCodeSchema });
