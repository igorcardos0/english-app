import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Grupo (app): toda rota exige sessão verificada no servidor (SR-FE-06). Sem navegação aqui: o onboarding
 * (`(app)/onboarding`, rodada 2) fica em modo foco; as abas usam `(main)/layout.tsx`.
 */
export default async function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  await requireUser();
  return <ToastProvider>{children}</ToastProvider>;
}
