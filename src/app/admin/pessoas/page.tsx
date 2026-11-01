import type { Metadata } from "next";

import { AdminPagination } from "@/components/admin/admin-pagination";
import {
  AdminFilterSelect,
  AdminSearch,
  ClearFiltersButton,
} from "@/components/admin/admin-toolbar";
import { PeopleTable } from "@/components/admin/people-table";
import { PageTitle } from "@/components/layout/page-title";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { formatNumber } from "@/lib/admin/format";
import {
  activePeopleFilterCount,
  parsePeopleFilters,
  peopleSearch,
  PEOPLE_SCAN_LIMIT,
} from "@/lib/admin/people-query";
import { listClassOptions, listPeople } from "@/lib/admin/queries/people";
import type { SearchParams } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Pessoas" };

/** /admin/pessoas (RF-15, pessoas.md). SR-FE-07: a página também chama requireAdmin(). */
export default async function AdminPeoplePage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const filters = parsePeopleFilters(await searchParams);
  const [page, classes] = await Promise.all([listPeople(filters), listClassOptions()]);
  const activeFilters = activePeopleFilterCount(filters);
  const filtered = filters.q !== "" || activeFilters > 0;

  return (
    <>
      <PageTitle>Pessoas</PageTitle>
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
        <AdminSearch label="Buscar por nome ou e-mail" />
        <AdminFilterSelect
          label="Turma"
          param="turma"
          allLabel="Todas"
          options={[
            { value: "sem", label: "Sem turma" },
            ...classes.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
        <AdminFilterSelect
          label="Status"
          param="status"
          allLabel="Todos"
          options={[
            { value: "ativa", label: "Ativa" },
            { value: "suspensa", label: "Suspensa" },
            { value: "banida", label: "Banida" },
          ]}
        />
        <AdminFilterSelect
          label="Papel"
          param="papel"
          allLabel="Todos"
          options={[
            { value: "aluno", label: "Aluno" },
            { value: "admin", label: "Admin" },
          ]}
        />
        {activeFilters > 0 ? <ClearFiltersButton params={["turma", "status", "papel"]} /> : null}
      </div>

      {page === null ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Não deu para carregar as pessoas. Tente de novo."
            action={
              <ButtonLink
                href={`/admin/pessoas${peopleSearch(filters)}`}
                variant="secondary"
                iconStart="refresh"
              >
                Tentar de novo
              </ButtonLink>
            }
          />
        </Card>
      ) : page.total === 0 ? (
        <Card>
          <EmptyState
            mascot={null}
            title={
              page.emptyDatabase
                ? "Ainda não há pessoas cadastradas."
                : "Ninguém encontrado com esses filtros."
            }
            action={
              filtered ? (
                <ClearFiltersButton params={["q", "turma", "status", "papel"]} />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <p className="type-body-sm text-fg-muted">
            {formatNumber(page.total)} {page.total === 1 ? "pessoa" : "pessoas"}
          </p>
          {page.truncated ? (
            <InlineAlert variant="warning">
              Mostrando as primeiras {formatNumber(PEOPLE_SCAN_LIMIT)} pessoas. Refine a busca para
              encontrar as demais.
            </InlineAlert>
          ) : null}
          <PeopleTable
            rows={page.items.map((row) => ({
              id: row.id,
              displayName: row.display_name,
              avatarKey: row.avatar_key,
              role: row.role,
              className: row.class_name,
              weekXp: row.weekXp,
              lastSignInAt: row.last_sign_in_at,
              banned: row.banned,
              suspendedUntil: row.suspended_until,
            }))}
            classes={classes}
          />
          <AdminPagination
            page={page.page}
            pageCount={page.pageCount}
            hrefFor={(n) => `/admin/pessoas${peopleSearch(filters, n)}`}
          />
        </>
      )}
    </>
  );
}
