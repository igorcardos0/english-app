"use client";

import { useId, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

/** Nível concluído: etapas recolhidas por padrão; "Ver etapas" / "Ocultar etapas" (`aria-expanded`). */
export function CollapsibleStages({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="type-body-sm font-bold text-fg-success">{summary}</p>
        <Button
          variant="ghost"
          size="sm"
          iconEnd="chevron-down"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Ocultar etapas" : "Ver etapas"}
        </Button>
      </div>
      <div id={id} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
