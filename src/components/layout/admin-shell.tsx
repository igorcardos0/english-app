"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

import { ADMIN_SECTIONS, BACK_TO_APP_HREF } from "./admin-sections";
import { LogoLink } from "./logo";

const BACK_LINK =
  "inline-flex min-h-touch-target items-center gap-2 rounded-md px-2 type-label text-fg no-underline hover:bg-(--bt-button-ghost-bg-hover)";

/** Header do admin no mobile/tablet (< lg): voltar (ao app na raiz, à lista numa seção) + selo Admin. */
export function AdminHeader() {
  const pathname = usePathname();
  const inSection = pathname !== "/admin";
  return (
    <header className="header-scroll-border sticky top-0 z-(--bt-z-header) bg-canvas pt-[env(safe-area-inset-top)] lg:hidden">
      <div className="mx-auto flex h-header w-full max-w-admin items-center gap-2 px-2 sm:px-gutter">
        <Link href={inSection ? "/admin" : BACK_TO_APP_HREF} className={BACK_LINK}>
          <Icon name="arrow-left" />
          <span>{inSection ? "Administração" : "Voltar ao app"}</span>
        </Link>
        <div className="flex-1" />
        <Badge variant="admin" glyph="shield">
          Admin
        </Badge>
      </div>
    </header>
  );
}

export type AdminPendingCounts = Partial<Record<string, { count: number; noun: string }>>;

/**
 * Trilho do admin (≥ lg): logo + 6 seções + "Voltar ao app" (`nav aria-label="Administração"`).
 * `pending` (por href) mostra o contador com Badge `new` (README › trilho): erros reportados e denúncias abertas.
 */
export function AdminRail({ pending = {} }: { pending?: AdminPendingCounts }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Administração"
      className="fixed inset-y-0 left-0 z-(--bt-z-sticky) hidden w-side-rail flex-col gap-6 border-r-(length:--bt-border-width-default) border-default bg-surface px-4 py-6 lg:flex"
    >
      <div className="flex flex-col gap-2">
        <LogoLink href="/admin" label="Administração do BitEnglish" />
        <Badge variant="admin" glyph="shield" className="w-fit">
          Admin
        </Badge>
      </div>
      <ul className="flex flex-col gap-1">
        {ADMIN_SECTIONS.map((section) => {
          const active = pathname === section.href || pathname.startsWith(`${section.href}/`);
          return (
            <li key={section.href}>
              <Link
                href={section.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-touch-target-comfortable items-center gap-3 rounded-md px-3 type-body font-bold no-underline",
                  "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised",
                  active
                    ? "bg-brand-subtle text-(--bt-bottom-nav-fg-active)"
                    : "text-(--bt-bottom-nav-fg)",
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-2 left-0 w-1 rounded-sm bg-(--bt-bottom-nav-indicator)"
                  />
                ) : null}
                <Icon name={section.glyph} />
                <span className="flex-1">{section.label}</span>
                {pending[section.href] && (pending[section.href]?.count ?? 0) > 0 ? (
                  <Badge variant="new">
                    {pending[section.href]?.count}
                    <span className="sr-only"> {pending[section.href]?.noun}</span>
                  </Badge>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href={BACK_TO_APP_HREF} className={cn(BACK_LINK, "mt-auto")}>
        <Icon name="arrow-left" />
        <span>Voltar ao app</span>
      </Link>
    </nav>
  );
}
