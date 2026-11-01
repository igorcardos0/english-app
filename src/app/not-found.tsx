import type { Metadata } from "next";

import { LogoLink } from "@/components/layout/logo";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Página não encontrada" };

/**
 * 404 (README §5): mascote `surprised`, sem BottomNav, só o logo. Estático (não lê cookies): oferece o Início
 * (quem não está logado é levado para entrar) e a página inicial.
 * NÃO torne este componente dinâmico (`connection()`/`cookies()`): ele faz parte da árvore de todas as páginas e
 * tiraria `/`, `/termos` e `/privacidade` do CDN. URL inexistente cai em `[...slug]/page.tsx`, que é dinâmica e
 * renderiza este componente com o nonce da CSP.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="mx-auto flex h-header w-full max-w-app items-center px-gutter pt-[env(safe-area-inset-top)]">
        <LogoLink />
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-app flex-1 flex-col justify-center px-gutter py-section"
      >
        <EmptyState
          mascot="surprised"
          headingLevel={1}
          title="Página não encontrada"
          description="O link pode estar errado ou a página mudou de lugar."
          action={
            <>
              <ButtonLink href="/inicio" variant="primary">
                Ir para o Início
              </ButtonLink>
              <ButtonLink href="/" variant="ghost">
                Ir para a página inicial
              </ButtonLink>
            </>
          }
        />
      </main>
    </div>
  );
}
