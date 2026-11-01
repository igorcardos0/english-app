import { IllustratedIcon } from "@/components/ui/brand-image";
import { cn } from "@/lib/utils/cn";

export type StreakCounterProps = {
  /** Sequência exibida (`get_home_summary().streak.current`). */
  days: number;
  playedToday: boolean;
  className?: string;
};

/** Rótulo acessível (componentes.md › StreakCounter). */
export function streakLabel(days: number, playedToday: boolean): string {
  const count = days === 1 ? "1 dia" : `${days} dias`;
  if (days === 0) return "Sequência de 0 dias.";
  return `Sequência de ${count}. ${playedToday ? "Você já jogou hoje." : "Você ainda não jogou hoje."}`;
}

/**
 * Sequência de dias no Início (RF-04; componentes.md › StreakCounter): chama + número em pílula.
 * Variantes: `active` (jogou hoje), `pending` (sequência > 0 sem jogar hoje: ponto de aviso) e `zero` (chama apagada).
 * Estado nunca só por cor: o rótulo diz se já jogou hoje.
 */
export function StreakCounter({ days, playedToday, className }: StreakCounterProps) {
  const safeDays = Math.max(0, Math.floor(days));
  const pending = safeDays > 0 && !playedToday;
  return (
    <p
      role="img"
      aria-label={streakLabel(safeDays, playedToday)}
      className={cn(
        "relative inline-flex shrink-0 items-center gap-1 rounded-(--bt-radius-pill) bg-(--bt-badge-streak-bg) py-0.5 pr-3 pl-1 type-number text-(--bt-badge-streak-fg)",
        className,
      )}
    >
      <IllustratedIcon
        path="gamification/streak-flame"
        size={40}
        className={cn("shrink-0", safeDays === 0 && "opacity-40 grayscale")}
      />
      <span aria-hidden="true">{safeDays}</span>
      {pending ? (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-canvas bg-warning"
        />
      ) : null}
    </p>
  );
}
