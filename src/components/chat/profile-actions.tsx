"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Menu } from "@/components/ui/menu";
import { startDirectMessageAction } from "@/lib/chat/actions";
import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";

import { BlockDialog, type BlockRequest } from "./block-dialog";
import { ReportSheet, type ReportTarget } from "./report-sheet";

export type ProfileActionsProps = {
  personId: string;
  name: string;
  blockedByMe: boolean;
  /** Suspensão do chat: botão desativado + "Seu chat está suspenso até {data}." */
  suspendedText: string | null;
};

/**
 * Ações do perfil público (perfil-configuracoes.md › Perfil público): "Enviar mensagem" (abre/cria a DM) — ou
 * "Desbloquear para conversar" — e o Menu "Mais ações para {nome}" (Bloquear/Desbloquear, Denunciar).
 */
export function ProfileActions({
  personId,
  name,
  blockedByMe,
  suspendedText,
}: ProfileActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [blockRequest, setBlockRequest] = useState<BlockRequest | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const startDm = () => {
    if (pending) return;
    setError(null);
    startTransition(async () => {
      try {
        // Sucesso = `redirect()` para /chat/dm/<id> (a ação não retorna).
        const result = await startDirectMessageAction({ personId });
        if (result && !result.ok) setError(result.message);
      } catch (thrown) {
        // O redirect do Next também chega aqui como exceção de navegação: deixa seguir.
        if (thrown && typeof thrown === "object" && "digest" in thrown) throw thrown;
        setError(GENERIC_ERROR_MESSAGE);
      }
    });
  };

  const unblock = () => setBlockRequest({ mode: "unblock", personId, personName: name });

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center gap-2">
        {blockedByMe ? (
          <Button fullWidth onClick={unblock} iconStart="block">
            Desbloquear para conversar
          </Button>
        ) : (
          <Button
            fullWidth
            iconStart="message"
            loading={pending}
            disabled={Boolean(suspendedText)}
            aria-describedby={suspendedText ? "perfil-suspenso" : error ? "perfil-erro" : undefined}
            onClick={startDm}
          >
            Enviar mensagem
          </Button>
        )}
        <Menu
          label={`Mais ações para ${name}`}
          items={[
            blockedByMe
              ? { id: "unblock", label: `Desbloquear ${name}`, glyph: "block", onSelect: unblock }
              : {
                  id: "block",
                  label: `Bloquear ${name}`,
                  glyph: "block",
                  destructive: true,
                  onSelect: () => setBlockRequest({ mode: "block", personId, personName: name }),
                },
            {
              id: "report",
              label: `Denunciar ${name}`,
              glyph: "flag",
              destructive: true,
              onSelect: () =>
                setReportTarget({ type: "user", id: personId, personId, personName: name }),
            },
          ]}
        />
      </div>
      {suspendedText ? (
        <p id="perfil-suspenso" className="type-body-sm text-fg-muted">
          {suspendedText}
        </p>
      ) : null}
      {error ? (
        <p
          id="perfil-erro"
          role="alert"
          className="flex items-start gap-1 type-body-sm text-fg-danger"
        >
          <Icon name="warning" />
          <span>{error}</span>
        </p>
      ) : null}
      <BlockDialog
        request={blockRequest}
        onClose={() => setBlockRequest(null)}
        onDone={() => {
          setError(null);
          router.refresh();
        }}
      />
      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onRequestBlock={
          blockedByMe
            ? undefined
            : () => setBlockRequest({ mode: "block", personId, personName: name })
        }
      />
    </div>
  );
}
