import type { Metadata } from "next";
import Link from "next/link";

import { AdminFilterSelect } from "@/components/admin/admin-toolbar";
import { PageTitle } from "@/components/layout/page-title";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { formatNumber, formatRelative, formatShortDateTime } from "@/lib/admin/format";
import { REPORT_REASON_LABELS, REPORT_STATUS_LABELS, reportReasonLabel } from "@/lib/admin/labels";
import { listReportGroups, listXpAnomalies } from "@/lib/admin/queries/moderation";
import type { SearchParams } from "@/lib/admin/queries/shared";
import { requireAdmin } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Moderação" };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const ANOMALY_LABELS: Record<string, string> = {
  daily_cap: "Bateu o teto diário de XP com frequência",
  fast_sessions: "Partidas rápidas demais",
  daily_cap_and_fast_sessions: "Teto diário frequente e partidas rápidas demais",
};

/** /admin/moderacao (RF-18): fila de denúncias agrupadas por alvo; abertas (mais antigas primeiro) | resolvidas. */
export default async function AdminModerationPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const params = await searchParams;
  const scope = first(params.status) === "resolvidas" ? "closed" : "open";
  const kind = first(params.tipo);
  const reason = first(params.motivo);
  const [groups, openGroups, anomalies] = await Promise.all([
    listReportGroups(scope),
    scope === "open" ? Promise.resolve(null) : listReportGroups("open"),
    listXpAnomalies(),
  ]);
  const openCount = scope === "open" ? (groups?.length ?? 0) : (openGroups?.length ?? 0);
  const visible = (groups ?? []).filter(
    (g) =>
      (kind !== "mensagens" || g.kind === "message") &&
      (kind !== "pessoas" || g.kind === "person") &&
      (!reason || g.topReason === reason),
  );

  const tab = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex min-h-touch-target flex-1 items-center justify-center rounded-pill px-4 type-label no-underline sm:flex-none",
        active
          ? "bg-(--bt-tab-bg-selected) text-(--bt-tab-fg-selected) shadow-pixel-sm"
          : "text-(--bt-tab-fg)",
      )}
    >
      {label}
    </Link>
  );

  return (
    <>
      <PageTitle>Moderação</PageTitle>
      <nav
        aria-label="Situação das denúncias"
        className="flex w-full gap-1 rounded-pill bg-(--bt-tab-bg) p-1 sm:w-fit"
      >
        {tab("/admin/moderacao", `Abertas (${openCount})`, scope === "open")}
        {tab("/admin/moderacao?status=resolvidas", "Resolvidas", scope === "closed")}
      </nav>
      <div className="flex flex-col gap-3 sm:flex-row">
        <AdminFilterSelect
          label="Tipo"
          param="tipo"
          allLabel="Todas"
          options={[
            { value: "mensagens", label: "Mensagens" },
            { value: "pessoas", label: "Pessoas" },
          ]}
        />
        <AdminFilterSelect
          label="Motivo"
          param="motivo"
          allLabel="Todos"
          options={Object.entries(REPORT_REASON_LABELS).map(([value, label]) => ({ value, label }))}
        />
      </div>

      {groups === null ? (
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Não deu para carregar as denúncias. Tente de novo."
          />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="text-fg-muted">
              <Icon name="shield" size="lg" />
            </span>
            <h2 className="type-h3 text-fg">
              {scope === "open"
                ? "Nenhuma denúncia aberta. O chat está tranquilo."
                : "Nenhuma denúncia resolvida ainda."}
            </h2>
          </div>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((group) => {
            const reasonLabel = reportReasonLabel(group.topReason, group.topDetails);
            const kindLabel = group.kind === "message" ? "Mensagem" : "Pessoa";
            return (
              <Card
                as="li"
                key={group.leadId}
                variant="interactive"
                className="flex items-start gap-3"
              >
                <span className="mt-1 text-fg-danger">
                  <Icon name="flag" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <h2 className="type-body font-bold text-fg">
                    <Link
                      href={`/admin/moderacao/${group.leadId}`}
                      className="text-fg no-underline after:absolute after:inset-0 after:rounded-(--bt-card-radius) after:content-['']"
                    >
                      {kindLabel}
                      {group.roomLabel ? ` · ${group.roomLabel}` : ""} · {reasonLabel}
                    </Link>
                  </h2>
                  {group.snapshot !== null ? (
                    <p className="line-clamp-2 type-body-sm text-fg">
                      “{group.snapshot}” — {group.authorName ?? "usuário removido"}
                    </p>
                  ) : (
                    <p className="type-body-sm text-fg">{group.authorName ?? "usuário removido"}</p>
                  )}
                  <p className="flex flex-wrap items-center gap-2 type-caption text-fg-muted">
                    <Badge variant="new">
                      {group.count} {group.count === 1 ? "denúncia" : "denúncias"}
                    </Badge>
                    <span>{formatRelative(group.firstAt)}</span>
                    {scope === "closed" ? (
                      <span>
                        {REPORT_STATUS_LABELS[group.status] ?? group.status} por{" "}
                        {group.resolvedByName ?? "conta removida"} ·{" "}
                        {formatShortDateTime(group.resolvedAt)}
                      </span>
                    ) : null}
                  </p>
                </div>
              </Card>
            );
          })}
        </ul>
      )}

      {anomalies && anomalies.length > 0 ? (
        <Card aria-labelledby="anomalias-xp" className="flex flex-col gap-2">
          <h2 id="anomalias-xp" className="type-h3 text-fg">
            Padrões suspeitos de XP (30 dias)
          </h2>
          <ul className="flex flex-col divide-y divide-default">
            {anomalies.map((a) => (
              <li key={a.userId} className="flex flex-col gap-0.5 py-2">
                <Link href={`/admin/pessoas/${a.userId}`} className="type-body font-bold text-fg">
                  {a.displayName}
                </Link>
                <span className="type-body-sm text-fg-muted">
                  {ANOMALY_LABELS[a.reason] ?? a.reason} · {formatNumber(a.daysAtCap)} dias no teto
                  · {formatNumber(a.completedGames)} partidas
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
