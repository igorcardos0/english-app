/**
 * Código de convite de turma `AAAA-9A9` (ex.: RAIO-7K2) — módulo puro, SEM Zod (seguro em componente cliente:
 * contrato §4, "Zod nunca no bundle do cliente"). Mesmo formato do CHECK `classes_invite_code_format`.
 */
export const CLASS_CODE_PATTERN = /^[A-Z]{4}-[0-9][A-Z][0-9]$/;
/** "RAIO-7K2" = 8 caracteres com o hífen. */
export const CLASS_CODE_LENGTH = 8;
/** Entrada máxima aceita da URL/formulário antes de normalizar (nunca processa texto longo). */
export const CLASS_CODE_MAX_INPUT = 32;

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

export type ClassCodeResult = { success: true; data: string } | { success: false; message: string };

/** Validação do campo (cliente e servidor): mesmas regras e mensagens do `classCodeSchema`. */
export function validateClassCode(raw: unknown): ClassCodeResult {
  if (typeof raw !== "string") return { success: false, message: CLASS_CODE_MESSAGES.required };
  if (raw.length > CLASS_CODE_MAX_INPUT)
    return { success: false, message: CLASS_CODE_MESSAGES.format };
  const code = normalizeClassCode(raw);
  if (code.length === 0) return { success: false, message: CLASS_CODE_MESSAGES.required };
  if (!CLASS_CODE_PATTERN.test(code))
    return { success: false, message: CLASS_CODE_MESSAGES.format };
  return { success: true, data: code };
}

/** Código normalizado e válido, ou `null` (para `?codigo=` da URL — nunca ecoar valor inválido). */
export function parseClassCode(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > CLASS_CODE_MAX_INPUT) return null;
  const code = normalizeClassCode(raw);
  return CLASS_CODE_PATTERN.test(code) ? code : null;
}

/**
 * Normalização EXATA de `join_class_by_code` (supabase/migrations/20261029120700_functions_social.sql):
 * maiúsculas, remove tudo que não é A–Z/0–9 e, com 7 caracteres, põe o hífen depois do 4º. Diferente de
 * `normalizeClassCode` (que corta o excesso enquanto a pessoa digita), aqui texto a mais invalida o código —
 * usado no deep link `/t/[codigo]`, onde o valor vem pronto de um link. Inválido → `null`.
 */
export function parseInviteCodeStrict(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > CLASS_CODE_MAX_INPUT) return null;
  let code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length === 7) code = `${code.slice(0, 4)}-${code.slice(4)}`;
  return CLASS_CODE_PATTERN.test(code) ? code : null;
}
