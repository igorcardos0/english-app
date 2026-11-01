import Link from "next/link";

import { MonoLogo } from "./logo";

const FOOTER_LINK =
  "inline-flex min-h-touch-target items-center type-body-sm text-fg-link underline hover:text-fg";

/** Rodapé da landing e das páginas de leitura (landing.md › Microcopy "Rodapé"). Estático. */
export function MarketingFooter() {
  return (
    <footer className="border-t-(length:--bt-border-width-default) border-default bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex w-full max-w-landing flex-col gap-6 px-gutter py-section lg:flex-row lg:items-center lg:justify-between">
        <Link
          href="/"
          aria-label="BitEnglish, página inicial"
          className="inline-flex w-fit rounded-md"
        >
          <MonoLogo />
        </Link>
        <nav aria-label="Rodapé">
          <ul className="flex flex-col gap-x-6 sm:flex-row sm:flex-wrap sm:items-center">
            <li>
              <Link href="/termos" className={FOOTER_LINK}>
                Termos de uso
              </Link>
            </li>
            <li>
              <Link href="/privacidade" className={FOOTER_LINK}>
                Política de privacidade
              </Link>
            </li>
            <li>
              <a
                href="https://creativecommons.org/licenses/by/4.0/deed.pt-br"
                target="_blank"
                rel="noopener noreferrer"
                className={FOOTER_LINK}
              >
                Imagens de emoji: Twemoji (CC BY 4.0)
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            </li>
          </ul>
        </nav>
        <p className="type-body-sm text-fg-muted">© 2026 BitEnglish</p>
      </div>
    </footer>
  );
}
