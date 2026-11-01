/**
 * Memória por aparelho dos conteúdos já reportados (o banco não devolve "já reportado" para conteúdo).
 * Guarda só ids de conteúdo público (palavra/frase), nunca dado pessoal. Seguro no servidor.
 */
export const REPORTED_STORAGE_KEY = "bt-reported-content";
const MAX_ENTRIES = 300;

type Target = { wordId: string | null; sentenceId: string | null };

/** Chave do alvo: a palavra quando houver; senão a frase; `null` quando não há nenhum dos dois. */
export function reportTargetKey(target: Target): string | null {
  if (target.wordId) return `w:${target.wordId}`;
  if (target.sentenceId) return `s:${target.sentenceId}`;
  return null;
}

function readAll(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(REPORTED_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function wasReported(target: Target): boolean {
  const key = reportTargetKey(target);
  return key !== null && readAll().includes(key);
}

export function rememberReported(target: Target): void {
  const key = reportTargetKey(target);
  if (key === null || typeof window === "undefined") return;
  const next = [...readAll().filter((k) => k !== key), key].slice(-MAX_ENTRIES);
  try {
    window.localStorage.setItem(REPORTED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Armazenamento indisponível: vale só a resposta do servidor.
  }
}
