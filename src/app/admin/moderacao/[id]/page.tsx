import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PersonStatusBadge } from "@/components/admin/person-status-badge";
import { ReportActions } from "@/components/admin/report-actions";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { formatDateTime, formatTime } from "@/lib/admin/format";
import { REPORT_STATUS_LABELS, reportDetailsText, reportReasonLabel } from "@/lib/admin/labels";
import { getReportDetail } from "@/lib/admin/queries/moderation";
import { UUID_PATTERN } from "@/lib/admin/queries/shared";
import { personActionRules } from "@/lib/admin/rules";
import { requireAdmin } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Denúncia" };

type Params = Promise<{ id: string }>;

/** /admin/moderacao/[id] — detalhe da denúncia (moderacao.md): contexto ± 5, autor, histórico e ações. */
export default async function AdminReportPage({ params }: { params: Params }) {
  const me = await requireAdmin();
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const detail = await getReportDetail(id);
  if (detail === null) notFound();

  const back = (
    <Link
      href="/admin/moderacao"
      className="inline-flex min-h-touch-target items-center gap-1 type-label text-fg"
    >
      <Icon name="chevron-left" />
      <span>Moderação</span>
    </Link>
  );
  if (detail === "error") {
    return (
      <>
        {back}
        <h1 tabIndex={-1} className="type-h1 text-fg">
          Denúncia
        </h1>
        <Card>
          <EmptyState
            mascot={null}
            title="Não deu para carregar"
            description="Tente de novo em instantes."
          />
        </Card>
      </>
    );
  }

  const open = detail.reports.filter((r) => r.status === "open");
  const scope = open.length > 0 ? open : detail.reports;
  const counts = new Map<string, number>();
  for (const r of scope) {
    const label = reportReasonLabel(r.reason, r.details);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const topReason = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
  const detailsTexts = scope
    .map((r) => reportDetailsText(r.details))
    .filter((t): t is string => t !== null);
  const last = detail.reports.at(-1);
  const authorRules = detail.author
    ? (() => {
        const rules = personActionRules({
          selfId: me.id,
          targetId: detail.author.id,
          targetRole: detail.author.role === "admin" ? "admin" : "student",
          hasClass: false,
          suspended: detail.author.suspendedUntil !== null,
          banned: detail.author.banned,
        });
        return {
          suspend: rules.suspend,
          liftSuspension: rules.liftSuspension,
          ban: rules.ban,
          unban: rules.unban,
        };
      })()
    : null;

  const title =
    detail.kind === "message"
      ? `Denúncia de mensagem${detail.message?.roomLabel ? ` · Sala ${detail.message.roomLabel}` : ""}`
      : `Denúncia de pessoa · ${detail.author?.displayName ?? "usuário removido"}`;

  return (
    <>
      {back}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h1 tabIndex={-1} className="type-h1 text-fg">
              {title}
            </h1>
            <p className="type-body text-fg-muted">
              {scope.length} {scope.length === 1 ? "denúncia" : "denúncias"} · motivo mais citado:{" "}
              {topReason}
            </p>
          </div>
          {open.length === 0 && last ? (
            <InlineAlert variant="info">
              Esta denúncia já foi{" "}
              {(REPORT_STATUS_LABELS[last.status] ?? "resolvida").toLowerCase()} por{" "}
              {detail.resolvedByName ?? "conta removida"} em {formatDateTime(last.resolvedAt)}.
              {last.resolutionNote ? ` Nota: ${last.resolutionNote}` : ""}
            </InlineAlert>
          ) : null}

          <Card aria-labelledby="contexto" className="flex flex-col gap-3">
            <CardTitle id="contexto">
              {detail.kind === "message" ? "Contexto" : "Últimas mensagens públicas"}
            </CardTitle>
            {detail.kind === "message" && detail.context.length === 0 ? (
              <>
                <p className="type-body-sm text-fg-muted">
                  A mensagem não existe mais (retenção). Texto no momento da denúncia:
                </p>
                <p className="rounded-md border-pixel border-line-danger p-3 type-body text-fg">
                  {detail.snapshot}
                </p>
              </>
            ) : detail.context.length === 0 ? (
              <p className="type-body-sm text-fg-muted">Nenhuma mensagem pública desta pessoa.</p>
            ) : (
              <div role="log" aria-live="off" aria-label="Mensagens">
                <ol className="flex flex-col gap-2">
                  {detail.context.map((m) => (
                    <li
                      key={m.id}
                      className={cn(
                        "flex items-start gap-2 rounded-md p-2",
                        m.reported
                          ? "border-pixel border-line-danger bg-danger-subtle"
                          : "bg-surface-sunken",
                      )}
                    >
                      <Avatar avatarKey={m.senderAvatar} size="sm" removed={!m.senderId} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <p className="flex flex-wrap items-baseline gap-2 type-caption text-fg-muted">
                          <span className="font-bold text-fg">
                            {m.senderName ?? "usuário removido"}
                          </span>
                          <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
                          {m.reported ? (
                            <span className="inline-flex items-center gap-1 font-bold text-fg-danger">
                              <Icon name="flag" />
                              Mensagem denunciada
                            </span>
                          ) : null}
                        </p>
                        {m.deleted ? (
                          <p className="type-body-sm text-fg-muted italic">
                            Mensagem removida pela moderação
                          </p>
                        ) : (
                          <p lang="en" className="type-body-sm whitespace-pre-wrap text-fg">
                            {m.body}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {detail.kind === "message" && detail.message?.deleted && detail.snapshot ? (
              <p className="type-caption text-fg-muted">
                Texto no momento da denúncia: “{detail.snapshot}”
              </p>
            ) : null}
          </Card>

          {detailsTexts.length > 0 ? (
            <Card aria-labelledby="detalhes-enviados" className="flex flex-col gap-2">
              <CardTitle id="detalhes-enviados">Detalhes enviados</CardTitle>
              <ul className="flex flex-col gap-1">
                {detailsTexts.map((text, index) => (
                  <li key={index} className="border-l-4 border-default pl-2 type-body-sm text-fg">
                    {text}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          <Card aria-labelledby="autor" className="flex flex-col gap-2">
            <CardTitle id="autor">Autor</CardTitle>
            {detail.author ? (
              <>
                <Link
                  href={`/admin/pessoas/${detail.author.id}`}
                  className="flex items-center gap-2 type-body font-bold text-fg"
                >
                  <Avatar avatarKey={detail.author.avatarKey} size="sm" />
                  {detail.author.displayName}
                </Link>
                <PersonStatusBadge
                  banned={detail.author.banned}
                  suspendedUntil={detail.author.suspendedUntil}
                />
                <p className="type-body-sm text-fg-muted">
                  Histórico: {detail.history.suspensions}{" "}
                  {detail.history.suspensions === 1 ? "suspensão" : "suspensões"},{" "}
                  {detail.history.bans} {detail.history.bans === 1 ? "ban" : "bans"},{" "}
                  {detail.history.reports} {detail.history.reports === 1 ? "denúncia" : "denúncias"}
                </p>
              </>
            ) : (
              <p className="type-body-sm text-fg-muted">usuário removido</p>
            )}
          </Card>
          <Card aria-labelledby="acoes-denuncia" className="flex flex-col gap-3">
            <CardTitle id="acoes-denuncia">Ações</CardTitle>
            <ReportActions
              openIds={detail.openIds}
              closedIds={detail.closedIds}
              message={
                detail.message ? { id: detail.message.id, deleted: detail.message.deleted } : null
              }
              author={
                detail.author ? { id: detail.author.id, name: detail.author.displayName } : null
              }
              authorRules={authorRules}
              nextOpenId={detail.nextOpenId}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
