import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

import { Icon, type GlyphName } from "./icon";

export type InlineAlertVariant = "info" | "success" | "warning" | "danger";

const VARIANTS: Record<InlineAlertVariant, { box: string; glyph: GlyphName }> = {
  info: { box: "bg-info-subtle border-default", glyph: "info" },
  success: { box: "bg-success-subtle border-line-success", glyph: "check" },
  warning: { box: "bg-warning-subtle border-default", glyph: "warning" },
  danger: { box: "bg-danger-subtle border-line-danger", glyph: "warning" },
};

type InlineAlertProps = {
  variant?: InlineAlertVariant;
  title?: ReactNode;
  children: ReactNode;
  /** Ação opcional (Button/link), alinhada abaixo do texto. */
  action?: ReactNode;
  /**
   * Estático (padrão): sem role. Surgindo após uma ação: `alert` (danger, interrompe) ou `status` (educado).
   * `note` para avisos permanentes ("Não dá para desfazer.").
   */
  role?: "alert" | "status" | "note";
  className?: string;
};

/** Aviso dentro da página (componentes.md › InlineAlert). Cor nunca sozinha: glifo + texto. */
export function InlineAlert({
  variant = "info",
  title,
  children,
  action,
  role,
  className,
}: InlineAlertProps) {
  const style = VARIANTS[variant];
  return (
    <div
      role={role}
      className={cn("flex gap-3 rounded-md border-pixel p-4 text-fg", style.box, className)}
    >
      <Icon name={style.glyph} className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {title ? <p className="type-title">{title}</p> : null}
        <div className="type-body-sm">{children}</div>
        {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
