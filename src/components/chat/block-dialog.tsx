"use client";

import { useTransition } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { blockPersonAction, unblockPersonAction } from "@/lib/chat/actions";

export type BlockRequest = { mode: "block" | "unblock"; personId: string; personName: string };

export type BlockDialogProps = {
  request: BlockRequest | null;
  onClose(): void;
  /** Depois do sucesso (o pai atualiza a tela: esconde mensagens, troca o composer, `router.refresh()`…). */
  onDone(request: BlockRequest): void;
};

/**
 * ConfirmDialog de bloquear/desbloquear (chat.md › Bloquear e desbloquear). Foco inicial em "Cancelar".
 * Textos neutros ("Você bloqueou {nome}", "Essa pessoa…"). Erro: Toast e o estado anterior é mantido.
 */
export function BlockDialog({ request, onClose, onDone }: BlockDialogProps) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const blocking = request?.mode !== "unblock";
  const name = request?.personName ?? "";

  const confirm = () => {
    if (!request || pending) return;
    startTransition(async () => {
      const input = { personId: request.personId };
      let ok = false;
      try {
        const result = await (blocking ? blockPersonAction(input) : unblockPersonAction(input));
        ok = result.ok;
      } catch {
        ok = false;
      }
      if (ok) {
        toast.show(blocking ? `Você bloqueou ${name}.` : `Você desbloqueou ${name}.`, {
          variant: "success",
        });
        onDone(request);
        onClose();
      } else {
        toast.show(
          blocking
            ? "Não deu para bloquear agora. Tente de novo."
            : "Não deu para desbloquear agora. Tente de novo.",
          { variant: "error" },
        );
      }
    });
  };

  return (
    <ConfirmDialog
      open={request !== null}
      onCancel={onClose}
      onConfirm={confirm}
      loading={pending}
      title={blocking ? `Bloquear ${name}?` : `Desbloquear ${name}?`}
      description={
        blocking
          ? "Essa pessoa não vai poder enviar mensagens privadas para você, e as mensagens dela nas salas ficam escondidas para você. Ela não é avisada."
          : "Vocês voltam a poder conversar no privado."
      }
      confirmLabel={blocking ? "Bloquear" : "Desbloquear"}
      confirmVariant={blocking ? "danger" : "primary"}
    />
  );
}
