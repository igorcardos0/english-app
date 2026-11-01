import type { Metadata } from "next";
import Link from "next/link";

import { AdminFilterSelect, ClearFiltersButton } from "@/components/admin/admin-toolbar";
import { AuditDateRange } from "@/components/admin/audit-date-range";
import { AuditList } from "@/components/admin/audit-list";
import { PageTitle } from "@/components/layout/page-title";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import {
  activeAuditFilterCount,
  AUDIT_PERIODS,
  auditSearch,
  parseAuditFilters,
} from "@/lib/admin/audit-query";
import { formatNumber } from "@/lib/admin/format";
import { AUDIT_ACTION_OPTIONS, AUDIT_TARGET_GROUPS } from "@/lib/admin/labels";
import { listAdminOptions, listAudit } from "@/lib/admin/queries/audit";
import type { SearchParams } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Auditoria" };

/** /admin/auditoria (RF-20): somente leitura, mais recentes primeiro, cursor de 25, filtros na URL. */
export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const filters = parseAuditFilters(await searchParams);
  const [page, admins] = await Promise.all([listAudit(filters), listAdminOptions()]);
  const filtered = activeAuditFilterCount(filters) > 0;

  return (
    <>
      <PageTitle>Auditoria</PageTitle>
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <AdminFilterSelect
          label="Período"
          param="periodo"
          allLabel="Todo o período"
          options={AUDIT_PERIODS.filter((p) => p.value !== "tudo")}
        />
        <AdminFilterSelect
          label="Ação"
          param="acao"
          allLabel="Todas"
          options={AUDIT_ACTION_OPTIONS}
        />
        <AdminFilterSelect
          label="Admin"
          param="admin"
          allLabel="Todos"
          options={admins.map((a) => ({ value: a.id, label: a.name }))}
        />
        <AdminFilterSelect
          label="Alvo"
          param="alvo"
          allLabel="Todos"
          options={Object.entries(AUDIT_TARGET_GROUPS).map(([value, group]) => ({
            value,
            label: group.label,
          }))}
        />
        {filtered ? (
          <ClearFiltersButton
            params={["periodo", "de", "ate", "acao", "admin", "alvo", "alvoId"]}
          />
        ) : null}
      </div>
      {filters.period === "personalizado" ? <AuditDateRange /> : null}
      {filters.targetId ? (
        <p className="type-body-sm text-fg-muted">Mostrando só as ações sobre um alvo.</p>
      ) : null}

      {page === null ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar a auditoria."
            action={
              <ButtonLink
                href={`/admin/auditoria${auditSearch(filters)}`}
                variant="secondary"
                iconStart="refresh"
              >
                Tentar de novo
              </ButtonLink>
            }
          />
        </Card>
      ) : page.entries.length === 0 ? (
        <Card>
          <EmptyState
            mascot={null}
            title={
              filtered
                ? "Nenhum registro com esses filtros."
                : "Nenhuma ação administrativa registrada ainda."
            }
            action={
              filtered ? (
                <ClearFiltersButton
                  params={["periodo", "de", "ate", "acao", "admin", "alvo", "alvoId"]}
                />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <p className="type-body-sm text-fg-muted">
            {formatNumber(page.total)} {page.total === 1 ? "registro" : "registros"}
          </p>
          <AuditList
            entries={page.entries.map((e) => ({
              id: e.id,
              createdAt: e.createdAt,
              action: e.action,
              targetType: e.targetType,
              targetId: e.targetId,
              details: e.details,
              actorName: e.actor?.displayName ?? null,
              actorAvatar: e.actor?.avatarKey ?? null,
              targetName: e.targetName,
              targetHref: e.targetHref,
            }))}
          />
          <nav aria-label="Paginação" className="flex items-center justify-between gap-2">
            {filters.cursor ? (
              <Link
                href={`/admin/auditoria${auditSearch(filters)}`}
                className="inline-flex min-h-touch-target items-center gap-1 rounded-md px-3 type-label text-fg"
              >
                <Icon name="chevron-left" />
                Mais recentes
              </Link>
            ) : (
              <span />
            )}
            {page.next ? (
              <Link
                href={`/admin/auditoria${auditSearch(filters, page.next)}`}
                className="inline-flex min-h-touch-target items-center gap-1 rounded-md px-3 type-label text-fg"
              >
                Próxima
                <Icon name="chevron-right" />
              </Link>
            ) : null}
          </nav>
        </>
      )}
    </>
  );
}
