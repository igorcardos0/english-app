import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

export type ActionBarProps = {
  children: ReactNode;
  /** Nome do grupo para leitor de tela (padrão "Ações do jogo"). */
  label?: string;
  className?: string;
};

/**
 * Barra inferior de ações do tabuleiro (contrato O2-FE-02 §7.1): botões ≥ size.touch-target, intervalo space.2,
 * respiro da safe area inferior. Os filhos são Buttons/HintButton do próprio jogo.
 */
export function ActionBar({ children, label = "Ações do jogo", className }: ActionBarProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex w-full flex-wrap items-stretch justify-center gap-2 pt-2 pb-[max(var(--bt-space-2),env(safe-area-inset-bottom))]",
        "*:min-h-touch-target",
        className,
      )}
    >
      {children}
    </div>
  );
}
