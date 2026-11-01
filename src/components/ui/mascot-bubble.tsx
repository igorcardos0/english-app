import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Mascot, type ArtSize, type MascotPose } from "./brand-image";

type MascotBubbleProps = {
  pose: MascotPose;
  /** Título do balão (`typography.title`, `color.fg.brand`). */
  title?: ReactNode;
  /** Fala do Bit — texto real (o mascote é decorativo). Frases curtas, PT-BR. */
  children: ReactNode;
  /** `sm` (jogo, cards) ou `md` (vazios). */
  size?: Extract<ArtSize, "sm" | "md">;
  /** `inline` (Bit à esquerda) ou `stacked` (Bit em cima, telas estreitas). */
  layout?: "inline" | "stacked";
  className?: string;
};

/** Fala do Bit (componentes.md › MascotBubble). No escuro o Bit fica na placa clara (via `Mascot`). */
export function MascotBubble({
  pose,
  title,
  children,
  size = "sm",
  layout = "inline",
  className,
}: MascotBubbleProps) {
  const stacked = layout === "stacked";
  return (
    <div
      className={cn(
        "flex gap-4",
        stacked ? "flex-col items-center text-center" : "items-center",
        className,
      )}
    >
      <Mascot pose={pose} size={size} />
      <div className="relative min-w-0 flex-1 rounded-md border-pixel border-strong bg-surface px-4 py-3 text-fg">
        {/* Ponta do balão apontando para o Bit. */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute size-3 rotate-45 border-strong bg-surface",
            stacked
              ? "-top-1.5 left-1/2 -translate-x-1/2 border-t-(length:--bt-border-width-pixel) border-l-(length:--bt-border-width-pixel)"
              : "top-1/2 -left-1.5 -translate-y-1/2 border-b-(length:--bt-border-width-pixel) border-l-(length:--bt-border-width-pixel)",
          )}
        />
        {title ? <p className="type-title text-fg-brand">{title}</p> : null}
        <div className="type-body-sm">{children}</div>
      </div>
    </div>
  );
}
