"use client";

import { useId } from "react";

import { Button, type ButtonVariant } from "@/components/ui/button";
import type { GlyphName } from "@/components/ui/icon";
import type { ActionRule } from "@/lib/admin/rules";

/** Botão de ação do detalhe: desativado mostra o motivo em texto, perto (componentes.md › Estados › disabled). */
export function ActionButton({
  label,
  rule,
  onClick,
  variant = "secondary",
  glyph,
}: {
  label: string;
  rule: ActionRule;
  onClick: () => void;
  variant?: ButtonVariant;
  glyph?: GlyphName;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant={variant}
        size="sm"
        fullWidth
        iconStart={glyph}
        disabled={!rule.enabled}
        aria-describedby={rule.enabled ? undefined : id}
        onClick={onClick}
      >
        {label}
      </Button>
      {!rule.enabled && rule.reason ? (
        <p id={id} className="type-caption text-fg-muted">
          {rule.reason}
        </p>
      ) : null}
    </div>
  );
}
