/**
 * Validador de destino de redirecionamento (`voltar`, `next`, `redirectTo`) — SR-FE-09 (CWE-601).
 * Aceita só caminho interno: começa com UMA "/", sem "//", "/\", "\", esquema, "@" nem caractere de controle,
 * verificado no valor cru e em cada camada de `decodeURIComponent`. Função pura.
 */
const DEFAULT_FALLBACK = "/inicio";
const MAX_LENGTH = 2048;
const MAX_DECODE_ROUNDS = 5;
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;
const PROBE_ORIGIN = "http://bitenglish.invalid";

function isSafeCandidate(value: string): boolean {
  if (!value.startsWith("/")) return false;
  if (value.startsWith("//") || value.startsWith("/\\")) return false;
  if (value.includes("\\") || value.includes("@")) return false;
  if (CONTROL_CHARS.test(value)) return false;
  // Defesa extra: o navegador resolve o valor como caminho do próprio site.
  try {
    return new URL(value, PROBE_ORIGIN).origin === PROBE_ORIGIN;
  } catch {
    return false;
  }
}

export function safeRedirectPath(input: unknown, fallback: string = DEFAULT_FALLBACK): string {
  if (typeof input !== "string" || input.length === 0 || input.length > MAX_LENGTH) return fallback;

  let current = input;
  for (let round = 0; round <= MAX_DECODE_ROUNDS; round += 1) {
    if (!isSafeCandidate(current)) return fallback;
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return fallback; // sequência % malformada
    }
    if (decoded === current) return input;
    current = decoded;
  }
  return fallback; // codificação aninhada demais: suspeito
}
