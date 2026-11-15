"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import { regenerateInviteCodeAction } from "@/lib/admin/class-actions";

import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { useAdminAction } from "./use-admin-action";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Botão compacto "Copiar código {código}" (cards da lista e vazio da turma). */
export function CopyCodeButton({ code }: { code: string }) {
  const toast = useToast();
  return (
    <IconButton
      label={`Copiar código ${code}`}
      glyph="copy"
      onClick={async () => {
        const ok = await copyText(code);
        toast.show(ok ? "Código copiado." : `Não deu para copiar. O código é ${code}.`, {
          variant: ok ? "success" : "error",
        });
      }}
    />
  );
}

/**
 * Código de convite do detalhe da turma (turmas.md): código em `typography.number`, copiar, copiar link
 * (`${NEXT_PUBLIC_SITE_URL}/t/<código>`) e "Gerar novo código" (ConfirmDialog; o antigo para na hora).
 */
export function InviteCodePanel({
  classId,
  className,
  code,
  siteUrl,
}: {
  classId: string;
  className: string;
  code: string;
  siteUrl: string;
}) {
  const { run, pending, toast } = useAdminAction();
  const [confirm, setConfirm] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const link = `${siteUrl}/t/${code}`;

  async function copy(text: string, done: string) {
    if (await copyText(text)) {
      toast.show(done);
      return;
    }
    fieldRef.current?.select();
    toast.show("Copie com Ctrl+C.", { variant: "info" });
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`codigo-${classId}`} className="type-label text-fg">
        Código de convite
      </label>
      <div className="flex items-center gap-2">
        <input
          ref={fieldRef}
          id={`codigo-${classId}`}
          readOnly
          value={code}
          className="min-h-(--bt-input-height) w-full min-w-0 rounded-(--bt-input-radius) border-pixel border-(--bt-input-border) bg-surface-sunken px-4 type-number text-fg"
        />
        <IconButton
          label={`Copiar código ${code}`}
          glyph="copy"
          variant="secondary"
          onClick={() => copy(code, "Código copiado.")}
        />
        <IconButton
          label="Gerar novo código"
          glyph="refresh"
          variant="secondary"
          onClick={() => setConfirm(true)}
        />
      </div>
      <Button
        variant="ghost"
        size="sm"
        iconStart="share-ios"
        className="self-start"
        onClick={() => copy(link, "Link copiado.")}
      >
        Copiar link de convite
      </Button>

      <ReasonConfirmDialog
        open={confirm}
        onCancel={() => setConfirm(false)}
        title={`Gerar um novo código para ${className}?`}
        description={`O código ${code} vai parar de funcionar na hora. Quem já está na turma continua nela.`}
        confirmLabel="Gerar novo código"
        reasonOptional
        loading={pending}
        onConfirm={async (reason) => {
          const result = await run(() => regenerateInviteCodeAction({ classId, reason }), {
            errorPrefix: "Não deu para gerar o código; o antigo continua valendo.",
          });
          if (!result.ok) return false;
          setConfirm(false);
          toast.show(`Novo código: ${result.data.inviteCode}.`);
          return true;
        }}
      />
    </div>
  );
}
