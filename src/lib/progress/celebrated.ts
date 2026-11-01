/**
 * Conquistas já celebradas por este aparelho — módulo puro de navegador (sem React, sem Zod).
 * Chave localStorage "bt-achievements-celebrated" (JSON array de códigos), independente de
 * "bt-achievements-seen" (a marca "Nova" da grade). Sem armazenamento disponível, nada quebra:
 * a leitura devolve "não celebrada" e a escrita é ignorada.
 */
export const CELEBRATED_STORAGE_KEY = "bt-achievements-celebrated";

const MAX_CODES = 50;

function readCodes(): string[] {
  try {
    if (typeof window === "undefined") return [];
    const parsed: unknown = JSON.parse(window.localStorage.getItem(CELEBRATED_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

export function wasCelebrated(code: string): boolean {
  return readCodes().includes(code);
}

export function markCelebrated(code: string): void {
  try {
    if (typeof window === "undefined") return;
    const codes = readCodes().filter((value) => value !== code);
    codes.push(code);
    window.localStorage.setItem(CELEBRATED_STORAGE_KEY, JSON.stringify(codes.slice(-MAX_CODES)));
  } catch {
    // Sem armazenamento (aba privada, cota): a celebração pode se repetir numa próxima visita.
  }
}
