import { cn } from "@/lib/utils/cn";

import { Icon } from "./icon";

export type ProgressBarVariant = "default" | "success" | "segmented" | "timer";

export type ProgressBarProps = {
  value: number;
  max: number;
  variant?: ProgressBarVariant;
  /** Nome acessível ("Progresso da etapa", "Itens da partida"). */
  label: string;
  /** `aria-valuetext` ("2 de 3 jogos feitos"); padrão "{value} de {max}". */
  valueText?: string;
  /** `sm` = space.2 (padrão), `md` = space.3. */
  size?: "sm" | "md";
  className?: string;
};

/** Fração do timer a partir da qual a barra entra em alerta (últimos 30 %). */
export const TIMER_WARNING_RATIO = 0.3;

function clamp(value: number, max: number) {
  if (!Number.isFinite(value) || max <= 0) return 0;
  return Math.min(Math.max(value, 0), max);
}

/**
 * Progresso linear (componentes.md › ProgressBar): `role="progressbar"` com aria-valuenow/min/max/valuetext.
 * `segmented` desenha `max` segmentos (ex.: 3 jogos da etapa); `timer` esvazia e fica em alerta
 * (color.bg.warning + glifo timer) nos últimos 30 %.
 */
export function ProgressBar({
  value,
  max,
  variant = "default",
  label,
  valueText,
  size = "sm",
  className,
}: ProgressBarProps) {
  const safeMax = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 0;
  const now = clamp(value, safeMax);
  const ratio = safeMax > 0 ? now / safeMax : 0;
  const height = size === "md" ? "h-3" : "h-2";
  const warning = variant === "timer" && ratio <= TIMER_WARNING_RATIO;
  const complete = ratio >= 1;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={now}
      aria-valuetext={valueText ?? `${now} de ${safeMax}`}
      data-variant={variant}
      data-warning={warning ? "" : undefined}
      className={cn("flex min-w-0 items-center gap-2", className)}
    >
      {variant === "segmented" ? (
        <span aria-hidden="true" className="flex min-w-0 flex-1 gap-1">
          {Array.from({ length: safeMax }, (_, i) => (
            <span
              key={i}
              data-segment={i < now ? "filled" : "empty"}
              className={cn(
                "min-w-0 flex-1 rounded-sm",
                height,
                i < now
                  ? complete
                    ? "bg-(--bt-progress-fill-success)"
                    : "bg-(--bt-progress-fill)"
                  : "bg-(--bt-progress-track)",
              )}
            />
          ))}
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "relative min-w-0 flex-1 overflow-hidden rounded-sm bg-(--bt-progress-track)",
            height,
          )}
        >
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-sm transition-[width] duration-(--bt-duration-base) ease-pixel",
              variant === "success" || (variant === "default" && complete)
                ? "bg-(--bt-progress-fill-success)"
                : warning
                  ? "bg-warning"
                  : "bg-(--bt-progress-fill)",
            )}
            style={{ width: `${ratio * 100}%` }}
          />
        </span>
      )}
      {warning ? <Icon name="timer" className="text-fg-warning" /> : null}
    </div>
  );
}
