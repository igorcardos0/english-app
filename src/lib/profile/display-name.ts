/**
 * Nome de exibição — módulo puro, SEM Zod (seguro em componente cliente: "Zod nunca no bundle do cliente").
 * Mesmas regras do banco (docs/dados/modelo.md §5.1, CHECK `profiles_display_name_charset`) e mesma microcopy do
 * onboarding. `src/lib/profile/schema.ts` monta o schema Zod do servidor a partir daqui (uma fonte de verdade).
 */
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 20;
export const DAILY_GOALS = [5, 10, 15] as const;
export type DailyGoalMinutes = (typeof DAILY_GOALS)[number];

// Igual ao CHECK `profiles_display_name_charset`: latinas com acento, dígitos, espaço, _ . -
const DISPLAY_NAME_PATTERN = /^[A-Za-z0-9À-ÖØ-öø-ɏ _.-]+$/;

export const DISPLAY_NAME_MESSAGES = Object.freeze({
  required: "Digite um nome.",
  tooShort: "Use pelo menos 2 caracteres.",
  tooLong: "Use no máximo 20 caracteres.",
  charset: "Use letras, números e espaços.",
});

/** Normaliza como o trigger do banco: NFKC, espaços colapsados, sem bordas. */
export function normalizeDisplayName(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim();
}

export type DisplayNameResult =
  { success: true; data: string } | { success: false; message: string };

/** Normaliza e valida; devolve o nome pronto para gravar ou a 1ª mensagem de erro. */
export function validateDisplayName(value: unknown): DisplayNameResult {
  if (typeof value !== "string") return { success: false, message: DISPLAY_NAME_MESSAGES.required };
  const name = normalizeDisplayName(value);
  if (name.length === 0) return { success: false, message: DISPLAY_NAME_MESSAGES.required };
  if (name.length < DISPLAY_NAME_MIN)
    return { success: false, message: DISPLAY_NAME_MESSAGES.tooShort };
  if (name.length > DISPLAY_NAME_MAX)
    return { success: false, message: DISPLAY_NAME_MESSAGES.tooLong };
  if (!DISPLAY_NAME_PATTERN.test(name))
    return { success: false, message: DISPLAY_NAME_MESSAGES.charset };
  return { success: true, data: name };
}
