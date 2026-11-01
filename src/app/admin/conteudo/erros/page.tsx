import type { Metadata } from "next";
import Link from "next/link";

import { ContentReportActions } from "@/components/admin/content-report-actions";
import { AiGenerateButton, ContentSectionNav } from "@/components/admin/content-parts";
import { PageTitle } from "@/components/layout/page-title";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRelative } from "@/lib/admin/format";
import { contentReportReasonLabel, REPORT_STATUS_LABELS } from "@/lib/admin/labels";
import { countOpenContentReports, listContentReportGroups } from "@/lib/admin/queries/content";
import type { SearchParams } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Erros reportados" };

/** /admin/conteudo/erros — fila de `content_reports` agrupada (alvo × motivo). Nunca mostra quem reportou. */
export default async function AdminContentReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const scope = params.status === "resolvidos" ? "closed" : "open";
  const [groups, openCount] = await Promise.all([
    listContentReportGroups(scope),
    countOpenContentReports(),
  ]);

  const tab = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex min-h-touch-target items-center rounded-pill px-4 type-label no-underline",
        active ? "bg-brand text-fg-on-brand" : "bg-surface-sunken text-fg",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageTitle>Conteúdo</PageTitle>
        <AiGenerateButton />
      </div>
      <ContentSectionNav current="erros" openReports={openCount} />
      <nav aria-label="Situação dos reports" className="flex gap-2">
        {tab("/admin/conteudo/erros", "Abertos", scope === "open")}
        {tab("/admin/conteudo/erros?status=resolvidos", "Resolvidos", scope === "closed")}
      </nav>

      {groups === null ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Não deu para carregar os reports. Tente de novo."
          />
        </Card>
      ) : groups.length === 0 ? (
        <Card>
          <EmptyState
            mascot={null}
            title={
              scope === "open"
                ? "Nenhum erro reportado. Tudo certo por aqui."
                : "Nenhum report resolvido ainda."
            }
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((group) => {
            const reason = contentReportReasonLabel(group.reason, group.details[0]);
            return (
              <Card as="li" key={group.key} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {group.wordId ? (
                    <Link
                      href={`/admin/conteudo/palavra/${group.wordId}`}
                      className="type-body font-bold text-fg"
                    >
                      {group.label}
                    </Link>
                  ) : (
                    <span className="type-body font-bold text-fg">{group.label}</span>
                  )}
                  <Badge variant="new">
                    {group.count} {group.count === 1 ? "report" : "reports"}
                  </Badge>
                  {scope === "closed" ? (
                    <Badge variant="success">
                      {REPORT_STATUS_LABELS[group.status] ?? group.status}
                    </Badge>
                  ) : null}
                </div>
                <p className="type-body-sm text-fg">
                  {reason}
                  {group.gameName ? ` · ${group.gameName}` : ""} · {formatRelative(group.lastAt)}
                </p>
                {group.details.length > 0 ? (
                  <ul className="flex flex-col gap-1">
                    {group.details.map((text, index) => (
                      <li
                        key={index}
                        className="line-clamp-2 border-l-4 border-default pl-2 type-body-sm text-fg-muted"
                      >
                        {text}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {scope === "closed" && group.resolutionNote ? (
                  <p className="type-body-sm text-fg-muted">Nota: {group.resolutionNote}</p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  {group.wordId ? (
                    <Link
                      href={`/admin/conteudo/palavra/${group.wordId}`}
                      className="inline-flex min-h-touch-target items-center type-label text-fg-brand"
                    >
                      Editar palavra<span className="sr-only"> {group.label}</span>
                    </Link>
                  ) : null}
                  <ContentReportActions
                    ids={group.ids}
                    label={group.label}
                    closed={scope === "closed"}
                  />
                </div>
              </Card>
            );
          })}
        </ul>
      )}
    </>
  );
}
