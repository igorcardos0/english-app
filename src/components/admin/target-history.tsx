import Link from "next/link";

import { Card, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/admin/format";
import { auditActionLabel } from "@/lib/admin/labels";

export type HistoryEntry = {
  id: number;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
  actorName: string | null;
};

/** "Últimas ações sobre esta pessoa/turma" (pessoas.md) + "Ver na auditoria". Texto puro. */
export function TargetHistory({
  title,
  entries,
  auditHref,
}: {
  title: string;
  entries: readonly HistoryEntry[];
  auditHref: string;
}) {
  return (
    <Card aria-labelledby="historico-alvo" className="flex flex-col gap-3">
      <CardTitle id="historico-alvo">{title}</CardTitle>
      {entries.length === 0 ? (
        <p className="type-body-sm text-fg-muted">Nenhuma ação administrativa registrada ainda.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-default">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-0.5 py-2">
              <span className="type-body font-bold text-fg">
                {auditActionLabel(entry.action, entry.details, entry.createdAt)}
              </span>
              <span className="type-body-sm text-fg-muted">
                <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time> ·{" "}
                {entry.actorName ?? "conta removida"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link href={auditHref} className="type-label text-fg-brand">
        Ver na auditoria
      </Link>
    </Card>
  );
}
