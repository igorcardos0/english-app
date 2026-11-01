import Link from "next/link";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

const LINK =
  "inline-flex min-h-touch-target items-center gap-1 rounded-md px-3 type-label text-fg no-underline hover:bg-surface-raised";

/** Paginação (README): "‹ Anterior" / "Próxima ›" + "Página 2 de 13". Links reais (sem JS). */
export function AdminPagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={LINK}>
          <Icon name="chevron-left" />
          <span>Anterior</span>
        </Link>
      ) : (
        <span aria-hidden="true" className={cn(LINK, "invisible")}>
          Anterior
        </span>
      )}
      <span className="type-body-sm text-fg-muted">
        Página {page} de {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className={LINK}>
          <span>Próxima</span>
          <Icon name="chevron-right" />
        </Link>
      ) : (
        <span aria-hidden="true" className={cn(LINK, "invisible")}>
          Próxima
        </span>
      )}
    </nav>
  );
}
