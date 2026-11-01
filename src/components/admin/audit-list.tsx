"use client";

import Link from "next/link";
import { Fragment, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { auditDetailLines, auditReason } from "@/lib/admin/audit-details";
import { formatShortDateTime, shortId } from "@/lib/admin/format";
import { auditActionLabel, auditTargetTypeLabel } from "@/lib/admin/labels";
import { cn } from "@/lib/utils/cn";

export type AuditListEntry = {
  id: number;
  createdAt: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown>;
  actorName: string | null;
  actorAvatar: string | null;
  targetName: string | null;
  targetHref: string | null;
};

function targetText(entry: AuditListEntry): string {
  const type = auditTargetTypeLabel(entry.targetType);
  if (entry.targetType === "settings") return type;
  if (entry.targetName && entry.targetName !== type) return `${type} · ${entry.targetName}`;
  if (entry.targetName) return type;
  if (entry.targetType === "message") return "Mensagem";
  return `${type} · id ${shortId(entry.targetId)}`;
}

function Details({ entry }: { entry: AuditListEntry }) {
  const lines = auditDetailLines(entry.details);
  const reason = auditReason(entry.details);
  return (
    <div className="flex flex-col gap-2 rounded-md bg-surface-sunken p-3">
      {reason ? (
        <p className="type-body-sm text-fg">
          <span className="font-bold">Motivo: </span>
          <span className="whitespace-pre-wrap">{reason}</span>
        </p>
      ) : null}
      {lines.length > 0 ? (
        <dl className="grid grid-cols-1 gap-x-3 gap-y-1 type-body-sm sm:grid-cols-[auto_1fr]">
          {lines
            .filter((line) => line.label !== "Motivo" && line.label !== "Nota")
            .map((line, index) => (
              <Fragment key={index}>
                <dt className="font-bold text-fg">{line.label}</dt>
                <dd className="min-w-0 break-words text-fg">
                  {line.value !== undefined
                    ? line.value
                    : `Antes: ${line.before} → Depois: ${line.after}`}
                </dd>
              </Fragment>
            ))}
        </dl>
      ) : null}
      {entry.targetType === "message" ? (
        <p className="type-caption text-fg-muted">
          Conteúdo da mensagem não é guardado na auditoria.
        </p>
      ) : null}
      {entry.targetHref ? (
        <Link href={entry.targetHref} className="type-label text-fg-brand">
          Ver {auditTargetTypeLabel(entry.targetType).toLowerCase()}
        </Link>
      ) : null}
    </div>
  );
}

/** Lista da auditoria (AuditLogRow): somente leitura; cada linha expande o detalhe (`aria-expanded`). */
export function AuditList({ entries }: { entries: readonly AuditListEntry[] }) {
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const toggle = (id: number) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ul className="flex flex-col gap-2">
      {entries.map((entry) => {
        const when = formatShortDateTime(entry.createdAt);
        const expanded = open.has(entry.id);
        const reason = auditReason(entry.details);
        return (
          <li
            key={entry.id}
            className="rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg)"
          >
            <div className="grid grid-cols-1 gap-1 p-3 md:grid-cols-[8rem_10rem_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center md:gap-3">
              <time dateTime={entry.createdAt} className="type-body-sm text-fg-muted md:order-none">
                {when}
              </time>
              <span className="order-first flex items-center gap-2 type-body-sm text-fg md:order-none">
                <Avatar avatarKey={entry.actorAvatar} size="sm" removed={!entry.actorName} />
                <span className="truncate">{entry.actorName ?? "conta removida"}</span>
              </span>
              <span className="type-body font-bold text-fg">
                {auditActionLabel(entry.action, entry.details, entry.createdAt)}
              </span>
              <span className="min-w-0 truncate type-body-sm text-fg">
                {targetText(entry)}
                {reason ? <span className="block truncate text-fg-muted">{reason}</span> : null}
              </span>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`auditoria-${entry.id}`}
                onClick={() => toggle(entry.id)}
                className="inline-flex min-h-touch-target items-center gap-1 justify-self-start rounded-md px-2 type-label text-fg-brand hover:bg-surface-raised"
              >
                Ver detalhes da ação de {when}
                <Icon
                  name="chevron-down"
                  className={cn("transition-transform", expanded && "rotate-180")}
                />
              </button>
            </div>
            <div id={`auditoria-${entry.id}`} hidden={!expanded} className="px-3 pb-3">
              {expanded ? <Details entry={entry} /> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
