import { WS_BLOCKED_TERMS } from "@/games/word-search/logic";

/**
 * Filtro de conteúdo do tutor de IA (SR-FE-25): palavrões PT/EN e dados de contato, na entrada e na saída.
 * Reaproveita a lista do caça-palavras (`WS_BLOCKED_TERMS`, recorte de `public.profanity_terms` com 3–7 letras) e
 * acrescenta só os termos do seed do banco que ficam fora desse recorte (mais de 7 letras) — sem copiar a lista 2 vezes.
 * A cobertura completa do seed é conferida em `content-filter.test.ts` lendo a migration.
 * Módulo puro (servidor). Casamento por palavra inteira sobre o texto normalizado, como `normalize_chat_text`.
 */
const LONG_TERMS: readonly string[] = [
  "motherfucker",
  "bullshit",
  "dickhead",
  "cocksucker",
  "arrombado",
  "arrombada",
  "viadinho",
  "vagabunda",
  "retardado",
  "desgracado",
  "desgracada",
];

export const PROFANITY_TERMS: ReadonlySet<string> = new Set([
  ...WS_BLOCKED_TERMS.map((term) => term.toLowerCase()),
  ...LONG_TERMS,
]);

const LEET: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
};

/** Sem acento, minúsculas, leetspeak básico, pontuação → espaço, repetição ≥ 3 colapsada (≈ `normalize_chat_text`). */
export function normalizeForFilter(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[013457@$]/g, (ch) => LEET[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/(.)\1{2,}/g, "$1")
    .trim();
}

/** Sequências de letras soltas ("f d p") unidas em todas as janelas contíguas: "a f u c k" → … "fuck" … */
function spelledOutWords(words: readonly string[]): string[] {
  const out: string[] = [];
  let run: string[] = [];
  const flush = () => {
    for (let i = 0; i < run.length; i += 1) {
      for (let j = i + 2; j <= run.length; j += 1) out.push(run.slice(i, j).join(""));
    }
    run = [];
  };
  for (const word of words) {
    if (word.length === 1) run.push(word);
    else flush();
  }
  flush();
  return out;
}

export function containsProfanity(text: string): boolean {
  const normalized = normalizeForFilter(text);
  if (normalized === "") return false;
  const words = normalized.split(" ");
  if (words.some((word) => PROFANITY_TERMS.has(word))) return true;
  // Letras soltas unidas ("f.d.p" → "fdp"), como a variante do banco.
  return spelledOutWords(words.slice(0, 200)).some((word) => PROFANITY_TERMS.has(word));
}

const CONTACT_PATTERNS: readonly RegExp[] = [
  /https?:\/\//i,
  /\bwww\./i,
  /[^\s@]+@[^\s@]+\.[a-z]{2,}/i, // e-mail
  /\b[a-z0-9-]+\.(?:com|net|org|br|io|me|app|dev|info|xyz|link|site|online)\b/i, // domínio
  /(?:\d[\s().-]*){10,13}/, // telefone BR / CPF (10–13 dígitos, com separadores)
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i, // UUID
];

/** URL, domínio, e-mail, telefone/CPF ou UUID (≈ `contains_contact_info`). */
export function containsContactInfo(text: string): boolean {
  return CONTACT_PATTERNS.some((pattern) => pattern.test(text));
}

export function isBlockedContent(text: string): boolean {
  return containsProfanity(text) || containsContactInfo(text);
}
