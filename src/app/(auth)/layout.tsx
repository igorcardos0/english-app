import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { LogoLink } from "@/components/layout/logo";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Grupo (auth), modo foco (auth.md › Layout comum): logo centralizado → `/`, coluna/Card central, sem BottomNav.
 * O `ToastProvider` serve aos avisos de `/entrar?aviso=` ("Você saiu da conta.", "Sua conta foi excluída…").
 * Sempre dinâmico (`connection()`): fora de `STATIC_PATHS` a CSP é por requisição, com nonce (src/proxy.ts).
 */
export default async function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  await connection();
  return (
    <ToastProvider>
      <header className="flex justify-center px-gutter pt-[calc(env(safe-area-inset-top)+var(--bt-space-4))] pb-2">
        <LogoLink />
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="flex w-full flex-1 flex-col px-gutter pt-4 pb-[calc(env(safe-area-inset-bottom)+var(--bt-space-section))] md:items-center md:justify-center"
      >
        {children}
      </main>
    </ToastProvider>
  );
}
