/** Regras puras da celebração "Turma campeã" (usadas pelo Início no servidor e pelo componente cliente). */
export const CLASS_CHAMPION_CODE = "class-champion";
/** Só celebra se a conquista é recente (a turma ganhou na semana que acabou de fechar). */
export const CELEBRATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** `class-champion` desbloqueada há ≤ 7 dias? (função pura, para o servidor e os testes). */
export function isRecentUnlock(unlockedAt: string | null | undefined, today: Date): boolean {
  const now = today.getTime();
  if (!unlockedAt) return false;
  const at = Date.parse(unlockedAt);
  return Number.isFinite(at) && at <= now + 60_000 && now - at <= CELEBRATION_WINDOW_MS;
}
