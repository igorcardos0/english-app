import { cn } from "@/lib/utils/cn";

/**
 * ProgressBar `segmented` (componentes.md › ProgressBar): N segmentos com `space.1` de intervalo, `progress.track`
 * e `progress.fill`. `role="progressbar"` + `aria-valuetext` "Passo 2 de 6"; o texto "2 de 6" fica visível ao lado.
 * Criado aqui (O1-FE-01.3) porque o design system ainda não tinha o ProgressBar.
 */
export function StepProgress({
  current,
  total,
  className,
}: {
  current: number;
  total: number;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-1 items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={`Passo ${current} de ${total}`}
        aria-label="Progresso do primeiro acesso"
        className="flex min-w-0 flex-1 gap-1"
      >
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            aria-hidden="true"
            className={cn(
              "h-2 flex-1 rounded-sm",
              index < current ? "bg-(--bt-progress-fill)" : "bg-(--bt-progress-track)",
            )}
          />
        ))}
      </div>
      <span aria-hidden="true" className="shrink-0 type-label text-fg-muted">
        {current} de {total}
      </span>
    </div>
  );
}
