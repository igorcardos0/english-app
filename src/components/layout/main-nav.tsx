"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";

import { useChatUnread } from "@/components/chat/use-chat-unread";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Icon } from "@/components/ui/icon";
import { badgeText, unreadPhrase } from "@/lib/chat/unread";
import { shouldReduceMotion } from "@/lib/theme/preferences";
import { cn } from "@/lib/utils/cn";

import { CHAT_HREF, MAIN_NAV, isNavItemActive, type NavItem } from "./app-routes";
import { LogoLink } from "./logo";

/** Tocar no item já ativo (na raiz da aba) rola até o topo (navegacao.md §2). */
function scrollTopIfCurrent(event: MouseEvent<HTMLAnchorElement>, pathname: string, href: string) {
  if (pathname !== href) return;
  event.preventDefault();
  window.scrollTo({ top: 0, behavior: shouldReduceMotion() ? "auto" : "smooth" });
}

function NavIconImage({ item, active }: { item: NavItem; active: boolean }) {
  return <IllustratedIcon path={`nav/${item.icon}-${active ? "active" : "inactive"}`} size={32} />;
}

/** BottomNav fixa (mobile e tablet, < lg): 5 itens, rótulos sempre visíveis, `aria-current="page"`. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-(--bt-z-bottom-nav) border-t-(length:--bt-border-width-default) border-(--bt-bottom-nav-border) bg-(--bt-bottom-nav-bg) pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid h-bottom-nav max-w-app grid-cols-5 px-[env(safe-area-inset-left)]">
        {MAIN_NAV.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={(event) => scrollTopIfCurrent(event, pathname, item.href)}
                className={cn(
                  "relative flex flex-1 flex-col items-center justify-center gap-0.5 type-caption no-underline",
                  active ? "text-(--bt-bottom-nav-fg-active)" : "text-(--bt-bottom-nav-fg)",
                )}
              >
                <NavIconImage item={item} active={active} />
                <span>{item.label}</span>
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-4 bottom-0 h-1 rounded-sm bg-(--bt-bottom-nav-indicator)"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Trilho lateral (≥ lg): logo + 5 itens + Chat (separado por divisor) — navegacao.md §3.1 e §9. */
export function SideRail() {
  const pathname = usePathname();
  const chatActive = isNavItemActive(pathname, CHAT_HREF);
  const unread = useChatUnread()?.total ?? 0;
  const itemClass = (active: boolean) =>
    cn(
      "relative flex min-h-touch-target-comfortable items-center gap-3 rounded-md px-3 type-body font-bold no-underline",
      "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised",
      active ? "bg-brand-subtle text-(--bt-bottom-nav-fg-active)" : "text-(--bt-bottom-nav-fg)",
    );
  const indicator = (
    <span
      aria-hidden="true"
      className="absolute inset-y-2 left-0 w-1 rounded-sm bg-(--bt-bottom-nav-indicator)"
    />
  );

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-y-0 left-0 z-(--bt-z-sticky) hidden w-side-rail flex-col gap-6 border-r-(length:--bt-border-width-default) border-default bg-surface px-4 py-6 lg:flex"
    >
      <LogoLink href="/inicio" label="BitEnglish, ir para o Início" />
      <ul className="flex flex-col gap-1">
        {MAIN_NAV.map((item) => {
          const active = isNavItemActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={(event) => scrollTopIfCurrent(event, pathname, item.href)}
                className={itemClass(active)}
              >
                {active ? indicator : null}
                <NavIconImage item={item} active={active} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
        <li
          aria-hidden="true"
          className="my-2 border-t-(length:--bt-border-width-default) border-default"
        />
        <li>
          <Link
            href={CHAT_HREF}
            aria-current={chatActive ? "page" : undefined}
            className={itemClass(chatActive)}
          >
            {chatActive ? indicator : null}
            <span className="inline-flex size-icon-md items-center justify-center">
              <Icon name="message" />
            </span>
            <span>Chat</span>
            {unread > 0 ? (
              <>
                <span className="sr-only">, {unreadPhrase(unread)}</span>
                <span
                  aria-hidden="true"
                  className="ml-auto inline-flex min-w-6 items-center justify-center rounded-pill bg-(--bt-badge-new-bg) px-1.5 type-caption font-extrabold text-(--bt-badge-new-fg)"
                >
                  {badgeText(unread)}
                </span>
              </>
            ) : null}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
