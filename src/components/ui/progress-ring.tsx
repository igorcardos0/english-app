import { cn } from "@/lib/utils/cn";

import { Icon } from "./icon";

type ProgressRingProps = {
  value: number;
  max: number;
  /** Unidade exibida após o máximo (ex.: "min"). */
  unit?: string;
  /** Rótulo acessível ("Meta do dia: 7 de 10 minutos"). */
  label: string;
  className?: string;
};

// Geometria interna do SVG (unidades do viewBox, não px da página).
const VIEWBOX = 128;
const STROKE = 12;
const RADIUS = (VIEWBOX - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Anel da meta do dia (componentes.md › ProgressRing), caixa `size.art-md`; completo vira success + check. */
export function ProgressRing({ value, max, unit, label, className }: ProgressRingProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const complete = ratio >= 1;
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "relative inline-flex size-art-md shrink-0 items-center justify-center",
        className,
      )}
    >
      <svg
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        className="absolute inset-0 size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={VIEWBOX / 2}
          cy={VIEWBOX / 2}
          r={RADIUS}
          fill="none"
          stroke="var(--bt-progress-track)"
          strokeWidth={STROKE}
        />
        <circle
          cx={VIEWBOX / 2}
          cy={VIEWBOX / 2}
          r={RADIUS}
          fill="none"
          stroke={complete ? "var(--bt-progress-fill-success)" : "var(--bt-progress-fill)"}
          strokeWidth={STROKE}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
        />
      </svg>
      <span aria-hidden="true" className="relative flex flex-col items-center">
        {complete ? <Icon name="check" className="text-fg-success" /> : null}
        <span className="type-number-xl text-fg">{value}</span>
        <span className="type-body-sm text-fg-muted">
          /{max}
          {unit ? ` ${unit}` : ""}
        </span>
      </span>
    </div>
  );
}
