"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { resolveContentReportsAction } from "@/lib/admin/content-actions";

import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { useAdminAction } from "./use-admin-action";

type Mode = "resolved" | "dismissed" | "open";

/** Resolver / descartar / reabrir um grupo de erros reportados, com nota (`p_note`, vai para a auditoria). */
export function ContentReportActions({
  ids,
  label,
  closed,
}: {
  ids: readonly string[];
  label: string;
  closed: boolean;
}) {
  const { run, pending, toast } = useAdminAction();
  const [mode, setMode] = useState<Mode | null>(null);
  const titles: Record<Mode, string> = {
    resolved: "Marcar como resolvido?",
    dismissed: "Descartar este report?",
    open: "Reabrir este report?",
  };
  const verbs: Record<Mode, string> = {
    resolved: "Marcar como resolvido",
    dismissed: "Descartar",
    open: "Reabrir",
  };
  return (
    <div className="flex flex-wrap gap-2">
      {closed ? (
        <Button size="sm" variant="secondary" iconStart="undo" onClick={() => setMode("open")}>
          Reabrir<span className="sr-only"> report de {label}</span>
        </Button>
      ) : (
        <>
          <Button size="sm" iconStart="check" onClick={() => setMode("resolved")}>
            Marcar como resolvido<span className="sr-only">: {label}</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("dismissed")}>
            Descartar<span className="sr-only"> report de {label}</span>
          </Button>
        </>
      )}
      <ReasonConfirmDialog
        open={mode !== null}
        onCancel={() => setMode(null)}
        title={mode ? titles[mode] : ""}
        description={`${label} · ${ids.length} ${ids.length === 1 ? "report" : "reports"}.`}
        confirmLabel={mode ? verbs[mode] : ""}
        confirmVariant={mode === "dismissed" ? "danger" : "primary"}
        loading={pending}
        onConfirm={async (note) => {
          if (!mode) return false;
          const result = await run(() =>
            resolveContentReportsAction({ ids: [...ids], status: mode, note }),
          );
          if (!result.ok) return false;
          const done = mode;
          setMode(null);
          toast.show(
            done === "open"
              ? "Report reaberto."
              : done === "dismissed"
                ? "Report descartado."
                : "Report resolvido.",
          );
          return true;
        }}
      />
    </div>
  );
}
