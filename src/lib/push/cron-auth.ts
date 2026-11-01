import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

export const CRON_SECRET_MIN_LENGTH = 32;

const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();

/**
 * SR-FE-19: só `Authorization: Bearer <CRON_SECRET>`. Compara os SHA-256 dos dois valores com
 * `crypto.timingSafeEqual` (tamanho fixo de 32 bytes: nem o comprimento do segredo vaza por tempo).
 * Falha fechada: cabeçalho ausente/malformado, segredo ausente ou com menos de 32 caracteres → `false`.
 */
export function isAuthorizedCronRequest(
  authorization: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  if (typeof secret !== "string" || secret.length < CRON_SECRET_MIN_LENGTH) return false;
  if (typeof authorization !== "string" || !authorization.startsWith("Bearer ")) return false;
  const provided = authorization.slice("Bearer ".length);
  if (provided.length === 0 || provided.length > 512) return false;
  return timingSafeEqual(digest(provided), digest(secret));
}
