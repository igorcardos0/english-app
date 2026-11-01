import type { HomeSummary } from "./schema";

/**
 * Regras de exibição do Início (docs/design/ux/inicio.md › Microcopy e Estados). Módulo puro: recebe o "agora"
 * para ser testável sem relógio.
 */
export const BRT_TIME_ZONE = "America/Sao_Paulo";
export const AT_RISK_FROM_HOUR = 18;

const HOUR_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: BRT_TIME_ZONE,
  hour: "numeric",
  hourCycle: "h23",
});

const DAY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: BRT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Hora (0–23) no fuso de Brasília. */
export function brtHour(now: Date): number {
  return Number(HOUR_FORMAT.format(now)) % 24;
}

/** Dia "AAAA-MM-DD" no fuso de Brasília. */
export function brtDay(now: Date): string {
  return DAY_FORMAT.format(now);
}

export function homeSubtitle(summary: HomeSummary): string {
  if (summary.today.goalReached) return "Meta de hoje batida. Mandou bem!";
  if (summary.streak.current === 0) return "Comece uma sequência hoje.";
  if (summary.streak.playedToday) return "Bom ritmo! Falta pouco para a meta.";
  return "Bora manter a sequência?";
}

export type StreakAlert =
  { kind: "risk"; days: number } | { kind: "freeze"; freezes: number } | null;

/** Sequência > 0, ainda não jogou hoje e ≥ 18:00 em Brasília → alerta (com protetor: variante informativa). */
export function streakAlert(summary: HomeSummary, now: Date): StreakAlert {
  const { current, playedToday, freezes } = summary.streak;
  if (current <= 0 || playedToday || brtHour(now) < AT_RISK_FROM_HOUR) return null;
  return freezes > 0 ? { kind: "freeze", freezes } : { kind: "risk", days: current };
}

export type StageCardState =
  | { kind: "first"; href: string }
  | { kind: "continue"; href: string; level: number; stage: number; done: number; total: number }
  | { kind: "level-done"; href: string; finishedLevel: number; level: number }
  | { kind: "path-done" };

export function stageHref(stageId: string): string {
  return `/estudar/etapa/${encodeURIComponent(stageId)}`;
}

/** Estado do card "Continuar" a partir de `continue` (próxima etapa desbloqueada e não concluída). */
export function stageCardState(summary: HomeSummary): StageCardState {
  const next = summary.continue;
  if (!next) return { kind: "path-done" };
  const href = stageHref(next.stageId);
  if (next.gamesCompleted === 0 && next.stagePosition === 1) {
    if (next.levelPosition === 1) return { kind: "first", href };
    return {
      kind: "level-done",
      href,
      finishedLevel: next.levelPosition - 1,
      level: next.levelPosition,
    };
  }
  return {
    kind: "continue",
    href,
    level: next.levelPosition,
    stage: next.stagePosition,
    done: next.gamesCompleted,
    total: next.gamesRequired,
  };
}

export function goalText(summary: HomeSummary): string {
  if (summary.today.goalReached) return "Meta batida!";
  if (summary.today.minutes === 0) return "Jogue uma partida para começar.";
  return "Mais um pouco e você chega!";
}

/** Aluno sem nenhuma etapa feita ainda (primeiro acesso). */
export function isNewStudent(summary: HomeSummary): boolean {
  return stageCardState(summary).kind === "first" && summary.xp.total === 0;
}

export function reviewsTitle(count: number): string {
  if (count === 0) return "Nenhuma revisão hoje";
  return count === 1 ? "1 revisão pendente" : `${count} revisões pendentes`;
}

export function protectorText(freezes: number): string {
  return freezes === 1
    ? "Você tem 1 protetor de sequência. Se não jogar hoje, ele será usado."
    : `Você tem ${freezes} protetores de sequência. Se não jogar hoje, um deles será usado.`;
}
