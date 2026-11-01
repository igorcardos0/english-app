import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";

import { LogoLink } from "./logo";

const NAV_LINK =
  "min-h-touch-target items-center rounded-md px-3 type-label text-fg no-underline hover:bg-(--bt-button-ghost-bg-hover)";

/**
 * Header da landing e das páginas de leitura (landing.md): estático, sem dado de usuário (SR-FE-53).
 * O botão é sempre "Entrar" (a rodada 2 faz /entrar mandar quem já está logado para /inicio).
 * "Como funciona" some abaixo de 400 px e reaparece abaixo do CTA do hero.
 */
export function MarketingHeader() {
  return (
    <header className="header-scroll-border sticky top-0 z-(--bt-z-header) bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-header w-full max-w-landing items-center gap-2 px-gutter">
        <LogoLink />
        <nav aria-label="Seções" className="ml-auto flex items-center gap-1">
          <Link href="/#como-funciona" className={`${NAV_LINK} hidden xs:inline-flex`}>
            Como funciona
          </Link>
          <Link href="/#jogos" className={`${NAV_LINK} hidden lg:inline-flex`}>
            Jogos
          </Link>
          <Link href="/#faq" className={`${NAV_LINK} hidden lg:inline-flex`}>
            FAQ
          </Link>
        </nav>
        <ButtonLink href="/entrar" variant="secondary" size="sm">
          Entrar
        </ButtonLink>
      </div>
    </header>
  );
}
