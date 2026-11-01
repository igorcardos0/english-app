import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon, type GlyphName } from "./icon";

export type BadgeVariant =
  "xp" | "streak" | "new" | "admin" | "brand" | "success" | "warning" | "danger";

const VARIANTS: Record<BadgeVariant, string> = {
  xp: "bg-(--bt-badge-xp-bg) text-(--bt-badge-xp-fg)",
  streak: "bg-(--bt-badge-streak-bg) text-(--bt-badge-streak-fg)",
  new: "bg-(--bt-badge-new-bg) text-(--bt-badge-new-fg)",
  admin: "bg-(--bt-badge-admin-bg) text-(--bt-badge-admin-fg)",
  brand: "bg-brand text-fg-on-brand",
  // `status` do admin (Ativo/Suspenso/Banido): fundo subtle + texto da matiz + glifo.
  success: "bg-success-subtle text-fg-success",
  warning: "bg-warning-subtle text-fg-warning",
  danger: "bg-danger-subtle text-fg-danger",
};

type BadgeProps = {
  variant?: BadgeVariant;
  glyph?: GlyphName;
  children: ReactNode;
  className?: string;
};

/** Etiqueta curta ou contador, não interativa (componentes.md › Badge). */
export function Badge({ variant = "brand", glyph, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill px-2 py-1 type-caption font-extrabold whitespace-nowrap",
        VARIANTS[variant],
        className,
      )}
    >
      {glyph ? <Icon name={glyph} /> : null}
      {children}
    </span>
  );
}

/** "Em breve" (componentes.md › ComingSoonBadge). O item marcado continua focável e leva a uma explicação. */
export function ComingSoonBadge({
  withLock = false,
  className,
}: {
  withLock?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill bg-(--bt-badge-coming-soon-bg) px-2 py-1 type-caption font-extrabold whitespace-nowrap text-(--bt-badge-coming-soon-fg)",
        className,
      )}
    >
      {withLock ? <Icon name="lock" /> : null}
      Em breve
    </span>
  );
}
