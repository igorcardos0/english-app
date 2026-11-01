"use client";

import { useSyncExternalStore } from "react";

import { shouldReduceMotion, subscribeToPreferences } from "@/lib/theme/preferences";

/**
 * Assina as preferências do aparelho (evento interno, `storage`, `matchMedia`) e também o atributo
 * `data-motion` do `<html>`, para refletir qualquer caminho que o altere (ex.: o script de tema).
 */
function subscribe(onChange: () => void): () => void {
  const stopPreferences = subscribeToPreferences(onChange);
  const observer =
    typeof MutationObserver === "function" ? new MutationObserver(() => onChange()) : null;
  observer?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-motion"],
  });
  return () => {
    stopPreferences();
    observer?.disconnect();
  };
}

const getServerSnapshot = () => false;

/**
 * `true` quando o sistema pede `prefers-reduced-motion: reduce` **ou** o aluno ligou "Reduzir animações"
 * (`data-motion="reduce"` no `<html>`, `src/lib/theme/preferences.ts`). Reage a mudanças; `false` no SSR
 * (contrato O2-FE-02 §7.4).
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, shouldReduceMotion, getServerSnapshot);
}
