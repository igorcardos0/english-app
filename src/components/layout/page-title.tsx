import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * `h1` da tela (um por página, A4), focável por programa para receber o foco na troca de rota (A5).
 * Em sub-rotas registradas em `SUB_ROUTES` o h1 já está no AppHeader: não use este componente lá.
 */
export function PageTitle({
  children,
  subtitle,
  className,
}: {
  children: ReactNode;
  subtitle?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <h1 tabIndex={-1} className="truncate type-h1 text-fg">
        {children}
      </h1>
      {subtitle ? <p className="type-body text-fg-muted">{subtitle}</p> : null}
    </div>
  );
}
