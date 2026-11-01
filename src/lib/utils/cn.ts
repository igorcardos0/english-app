export type ClassValue = string | false | null | undefined;

/**
 * Junta classes condicionais. Sem tailwind-merge (dependência evitada): componentes não dependem de
 * sobrescrever uma utilidade conflitante via `className`; use as props de variante.
 */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}
