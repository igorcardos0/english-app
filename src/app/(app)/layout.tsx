import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { PendingResultsFlusher } from "@/games/engine/pending-results-flusher";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Grupo (app): toda rota exige sessão verificada no servidor (SR-FE-06). Sem navegação aqui: o onboarding
 * (`(app)/onboarding`, rodada 2) fica em modo foco; as abas usam `(main)/layout.tsx` e os jogos `(focus)/layout.tsx`.
 * `PendingResultsFlusher` reenvia as partidas guardadas no aparelho que não chegaram ao servidor.
 */
export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireUser();
  return (
    <ToastProvider>
      <PendingResultsFlusher />
      {children}
    </ToastProvider>
  );
}
