"use client";

import { useEffect } from "react";

import { submitResult } from "./result-submitter";
import { listPending } from "./storage";

/**
 * Reenvia, ao abrir o app (e quando a rede volta), as partidas guardadas no aparelho que não chegaram ao servidor
 * (jogos/README.md › Estados do envio). Não renderiza nada. Montado em `src/app/(app)/layout.tsx`.
 */
export function PendingResultsFlusher() {
  useEffect(() => {
    function flush() {
      for (const entry of listPending(Date.now())) submitResult(entry, 0);
    }
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, []);
  return null;
}
