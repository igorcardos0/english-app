import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { LogoLink } from "@/components/layout/logo";
import { Mascot } from "@/components/ui/brand-image";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/auth/actions";
import { CONTACT_EMAIL_PLACEHOLDER } from "@/lib/legal/types";

export const metadata: Metadata = {
  title: "Conta bloqueada",
  robots: { index: false, follow: false },
};

/**
 * Conta banida (D-A5; README §5 "Conta banida"): página inteira, sem BottomNav, texto genérico — nenhum dado do
 * usuário nem motivo. `handleAccountBanned()` já encerrou a sessão neste aparelho antes de trazer a pessoa aqui;
 * "Sair" cobre quem chegou com a sessão ainda ativa. Dinâmica (`connection()`): a CSP desta rota usa nonce.
 */
export default async function AccountBlockedPage() {
  await connection();
  return (
    <>
      <header className="flex justify-center px-gutter pt-[calc(env(safe-area-inset-top)+var(--bt-space-4))] pb-2">
        <LogoLink />
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-dialog flex-1 flex-col items-center justify-center gap-(--bt-space-stack-lg) px-gutter py-section text-center"
      >
        <Mascot pose="sad-encouraging" size="md" />
        <div className="flex flex-col gap-2">
          <h1 tabIndex={-1} className="type-h1 text-fg">
            Sua conta foi bloqueada
          </h1>
          <p className="type-body text-fg-muted">
            Esta conta não pode mais usar o BitEnglish. Se você acha que foi um engano, escreva para{" "}
            {CONTACT_EMAIL_PLACEHOLDER}.
          </p>
        </div>
        <div className="flex w-full flex-col gap-3">
          <form action={signOutAction}>
            <Button type="submit" variant="secondary" fullWidth>
              Sair
            </Button>
          </form>
          <Link
            href="/"
            className="inline-flex min-h-touch-target items-center justify-center rounded-md font-bold text-fg-link underline"
          >
            Ir para a página inicial
          </Link>
        </div>
      </main>
    </>
  );
}
