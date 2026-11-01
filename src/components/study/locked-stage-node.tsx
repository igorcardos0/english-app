"use client";

import type { ReactNode } from "react";

import { useToast } from "@/components/ui/toast";

/**
 * Nó bloqueado: continua focável (`aria-disabled`) para explicar; o toque mostra o Toast
 * "Conclua a Etapa {M−1} para liberar esta." (estudar.md › Microcopy).
 */
export function LockedStageNode({
  label,
  previousPosition,
  className,
  children,
}: {
  label: string;
  previousPosition: number;
  className?: string;
  children: ReactNode;
}) {
  const toast = useToast();
  const message =
    previousPosition >= 1
      ? `Conclua a Etapa ${previousPosition} para liberar esta.`
      : "Conclua o nível anterior para liberar esta etapa.";
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled="true"
      className={className}
      onClick={() => toast.show(message, { variant: "info" })}
    >
      {children}
    </button>
  );
}
