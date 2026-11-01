"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

import { useChatUnread } from "@/components/chat/use-chat-unread";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Icon } from "@/components/ui/icon";
import { IconLink } from "@/components/ui/icon-button";
import { chatButtonLabel } from "@/lib/chat/unread";
import { cn } from "@/lib/utils/cn";

import { CHAT_HREF, getSubRoute } from "./app-routes";
import { SymbolLink } from "./logo";

/** Navegações feitas dentro do app nesta aba (para decidir entre `router.back()` e o link da raiz da aba). */
let inAppNavigations = 0;

/**
 * Leva o foco ao `h1` da nova tela a cada troca de rota (A5) — o header de sub-rota ou o da página.
 * Não age no primeiro carregamento (o SkipLink continua sendo o 1º foco).
 */
function useRouteChangeFocus(pathname: string) {
  // Compara com a rota anterior (e não "1ª execução"): o StrictMode roda o efeito duas vezes no dev.
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    inAppNavigations += 1;
    const heading = document.querySelector<HTMLElement>("header h1, #conteudo h1");
    heading?.focus({ preventScroll: true });
  }, [pathname]);
}

/**
 * Botão voltar de sub-rota (navegacao.md §5): `router.back()` quando a tela anterior é do app;
 * aberto por link direto, vai para a raiz da aba. Sem JS, é um link normal.
 */
export function BackLink({ href, label = "Voltar" }: { href: string; label?: string }) {
  const router = useRouter();
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (inAppNavigations > 0 && window.history.length > 1) {
      event.preventDefault();
      router.back();
    }
  }
  return (
    <Link
      href={href}
      aria-label={label}
      onClick={onClick}
      className="inline-flex size-touch-target shrink-0 items-center justify-center rounded-(--bt-button-radius) text-fg hover:bg-(--bt-button-ghost-bg-hover)"
    >
      <Icon name="arrow-left" />
    </Link>
  );
}

function HeaderBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <header
      className={cn(
        "header-scroll-border sticky top-0 z-(--bt-z-header) bg-canvas pt-[env(safe-area-inset-top)]",
        className,
      )}
    >
      <div className="mx-auto flex h-header w-full max-w-app items-center gap-2 px-2 sm:px-gutter">
        {children}
      </div>
    </header>
  );
}

/**
 * AppHeader do app (navegacao.md §4).
 * - Raiz das abas: símbolo (→ /inicio) à esquerda; atalho do Chat à direita; em /perfil, Configurações.
 *   ≥ lg o símbolo e o Chat estão no trilho lateral: o header só aparece se tiver ação.
 * - Sub-rotas (`SUB_ROUTES`): voltar + título da tela, que é o `h1` da página.
 */
export function AppHeader() {
  const pathname = usePathname();
  useRouteChangeFocus(pathname);
  const sub = getSubRoute(pathname);
  // Não lidas: calculadas no cliente depois da hidratação (cache de 60 s); o Badge fica em posição absoluta (sem CLS).
  const unread = useChatUnread()?.total ?? 0;

  if (sub) {
    return (
      <HeaderBar>
        <BackLink href={sub.backHref} />
        <h1 tabIndex={-1} className="min-w-0 flex-1 truncate type-title text-fg">
          {sub.title}
        </h1>
      </HeaderBar>
    );
  }

  const isProfileRoot = pathname === "/perfil";
  return (
    <HeaderBar className={isProfileRoot ? undefined : "lg:hidden"}>
      <SymbolLink className="lg:hidden" />
      <div className="flex-1" />
      <IconLink
        href={CHAT_HREF}
        label={chatButtonLabel(unread)}
        glyph="message"
        badgeCount={unread}
        className="lg:hidden"
      />
      {isProfileRoot ? (
        <IconLink href="/perfil/configuracoes" label="Configurações">
          <IllustratedIcon path="actions/settings" size={32} />
        </IconLink>
      ) : null}
    </HeaderBar>
  );
}
