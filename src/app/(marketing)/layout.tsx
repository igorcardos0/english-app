import type { ReactNode } from "react";

import { MarketingFooter } from "@/components/layout/marketing-footer";
import { MarketingHeader } from "@/components/layout/marketing-header";
import { SkipLink } from "@/components/ui/skip-link";

/**
 * Grupo (marketing): páginas ESTÁTICAS (SSG, `○` no build — SR-FE-53). Nada aqui lê cookies, cabeçalhos,
 * parâmetros de URL nem dado de usuário.
 */
export default function MarketingLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <SkipLink />
      <MarketingHeader />
      <main id="conteudo" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <MarketingFooter />
    </>
  );
}
