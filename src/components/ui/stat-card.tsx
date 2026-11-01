import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

type StatCardProps = {
  /** Ícone ilustrado (`size.icon-lg`); sempre decorativo. */
  icon: ReactNode;
  /** Número (já formatado). */
  value: ReactNode;
  /** Rótulo curto ("sequência atual"). */
  label: string;
  /** Dica lida pelo leitor de tela depois do rótulo (`aria-describedby`), ex.: definição de "palavras aprendidas". */
  hint?: string;
  className?: string;
};

/**
 * Número + rótulo (componentes.md › StatCard). Não interativo. Número e rótulo no mesmo elemento,
 * para a leitura "12, sequência atual"; o ícone fica fora da árvore de acessibilidade.
 */
export function StatCard({ icon, value, label, hint, className }: StatCardProps) {
  const hintId = useId();
  return (
    <div
      className={cn(
        // Empilhado (ícone em cima): em 2 colunas a 360 px a linha ícone + texto deixava ~60 px para o número e
        // quebrava "+46 XP" letra a letra.
        "flex min-w-0 flex-col items-start gap-2 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-(--bt-card-padding) shadow-(--bt-card-shadow)",
        className,
      )}
    >
      <span aria-hidden="true" className="flex size-icon-lg shrink-0 items-center justify-center">
        {icon}
      </span>
      <p className="flex min-w-0 flex-col" aria-describedby={hint ? hintId : undefined}>
        <span className="type-number-lg whitespace-nowrap text-fg">{value}</span>
        <span className="sr-only">, </span>
        <span className="type-caption text-fg-muted">{label}</span>
      </p>
      {hint ? (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
