"use client";

import { useEffect } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

/** Ao abrir a trilha, rola até a etapa atual sem mover o foco (estudar.md › Layout); sem animação com movimento reduzido. */
export function ScrollToCurrent() {
  const reduce = useReducedMotion();
  useEffect(() => {
    const node = document.querySelector<HTMLElement>("[data-current-stage]");
    node?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    // Só no primeiro carregamento da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
