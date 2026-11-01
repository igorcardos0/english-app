import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/** Contêiner de carregamento (componentes.md › Skeleton): `aria-busy` + "Carregando…" para leitor de tela. */
export function Skeleton({
  children,
  label = "Carregando…",
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div aria-busy="true" className={cn("flex flex-col gap-(--bt-space-stack-md)", className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Bloco com a forma do conteúdo final (decorativo). Tamanho por classes (`h-6 w-1/2`, `size-avatar-lg`…). */
export function SkeletonBlock({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("skeleton-block block rounded-md", className)} />;
}
