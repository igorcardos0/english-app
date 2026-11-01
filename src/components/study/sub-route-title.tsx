"use client";

// Título dinâmico de sub-rota no AppHeader (ex.: "Nível 2 · Etapa 5" em /estudar/etapa/[id]).
// A página (Server Component) renderiza <SubRouteTitle title="…" />; o header mostra <DynamicSubRouteTitle />,
// que lê o título registrado para o pathname atual (ou o fallback). Sem contexto: um store mínimo por pathname.
import { usePathname } from "next/navigation";
import { useLayoutEffect, useSyncExternalStore } from "react";

const titles = new Map<string, string>();
const listeners = new Set<() => void>();

function normalize(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function emit() {
  for (const cb of listeners) cb();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Registra o título da sub-rota atual. Não renderiza nada; some ao sair da página. */
export function SubRouteTitle({ title }: { title: string }) {
  const pathname = normalize(usePathname());
  useLayoutEffect(() => {
    titles.set(pathname, title);
    emit();
    return () => {
      if (titles.get(pathname) === title) titles.delete(pathname);
      emit();
    };
  }, [pathname, title]);
  return null;
}

/** Texto do `h1` do AppHeader numa sub-rota com título dinâmico. */
export function DynamicSubRouteTitle({ fallback }: { fallback: string }) {
  const pathname = normalize(usePathname());
  const title = useSyncExternalStore(
    subscribe,
    () => titles.get(pathname) ?? null,
    () => null,
  );
  return <>{title ?? fallback}</>;
}
