"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { MESSAGE_REASON_MAX } from "@/lib/admin/labels";
import {
  deleteMessageAction,
  resolveReportsAction,
  restoreMessageAction,
} from "@/lib/admin/moderation-actions";
import type { ActionRule } from "@/lib/admin/rules";

import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { useAdminAction } from "./use-admin-action";
import { UserModerationActions } from "./user-moderation-actions";

const UNDO_NOTE = "Desfeito pela moderação (Desfazer).";

type Props = {
  openIds: readonly string[];
  closedIds: readonly string[];
  message: { id: string; deleted: boolean } | null;
  author: { id: string; name: string } | null;
  authorRules: {
    suspend: ActionRule;
    liftSuspension: ActionRule;
    ban: ActionRule;
    unban: ActionRule;
  } | null;
  nextOpenId: string | null;
};

/**
 * Ações da denúncia (moderacao.md): Apagar/Restaurar mensagem, Suspender/Banir o autor (componente compartilhado
 * com Pessoas), Resolver, Descartar e Desfazer (reabrir). Ao resolver, avança para a próxima denúncia aberta.
 */
export function ReportActions({
  openIds,
  closedIds,
  message,
  author,
  authorRules,
  nextOpenId,
}: Props) {
  const router = useRouter();
  const { run, pending, toast } = useAdminAction();
  const [dialog, setDialog] = useState<
    null | "delete" | "resolve" | "dismiss" | "reopen" | "restore"
  >(null);
  const isOpen = openIds.length > 0;

  function advance() {
    router.push(nextOpenId ? `/admin/moderacao/${nextOpenId}` : "/admin/moderacao");
  }

  async function resolveAll(
    status: "resolved" | "dismissed" | "open",
    note: string,
    ids: readonly string[],
  ) {
    if (ids.length === 0) return true;
    const result = await run(() => resolveReportsAction({ reportIds: [...ids], status, note }));
    return result.ok;
  }

  return (
    <div className="flex flex-col gap-3">
      {message?.deleted ? (
        <InlineAlert
          variant="info"
          action={
            <Button
              size="sm"
              variant="secondary"
              iconStart="undo"
              onClick={() => setDialog("restore")}
            >
              Restaurar mensagem
            </Button>
          }
        >
          Esta mensagem já foi apagada.
        </InlineAlert>
      ) : null}

      {isOpen ? (
        <>
          {message && !message.deleted ? (
            <Button
              variant="danger"
              size="sm"
              fullWidth
              iconStart="trash"
              onClick={() => setDialog("delete")}
            >
              Apagar mensagem
            </Button>
          ) : null}
          {author && authorRules ? (
            <UserModerationActions
              user={author}
              rules={authorRules}
              context="moderation"
              onDone={async (kind, reason) => {
                const ok = await resolveAll(
                  "resolved",
                  `${kind === "ban" ? "Autor banido" : "Chat suspenso"}: ${reason}`.slice(0, 300),
                  openIds,
                );
                if (ok) advance();
              }}
            />
          ) : (
            <p className="type-body-sm text-fg-muted">
              usuário removido — ações sobre a pessoa desativadas.
            </p>
          )}
          <Button size="sm" fullWidth iconStart="check" onClick={() => setDialog("resolve")}>
            Resolver denúncia
          </Button>
          <Button variant="secondary" size="sm" fullWidth onClick={() => setDialog("dismiss")}>
            Descartar denúncia
          </Button>
        </>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          fullWidth
          iconStart="undo"
          onClick={() => setDialog("reopen")}
        >
          Desfazer (reabrir denúncia)
        </Button>
      )}

      <ReasonConfirmDialog
        open={dialog === "delete"}
        onCancel={() => setDialog(null)}
        title="Apagar esta mensagem?"
        description='Ela some para todos e aparece como "Mensagem removida pela moderação".'
        confirmLabel="Apagar"
        reasonMax={MESSAGE_REASON_MAX}
        loading={pending}
        onConfirm={async (reason) => {
          if (!message) return false;
          const result = await run(() =>
            deleteMessageAction({ messageId: message.id, reason, reportIds: [...openIds] }),
          );
          if (!result.ok) return false;
          setDialog(null);
          const ids = [...openIds];
          toast.show("Mensagem apagada.", {
            action: {
              label: "Desfazer",
              onClick: () =>
                void run(() =>
                  restoreMessageAction({ messageId: message.id, reportIds: ids, note: UNDO_NOTE }),
                ).then((undo) => {
                  if (undo.ok) toast.show("Ação desfeita.");
                  else toast.show("Não deu para desfazer. Tente de novo.", { variant: "error" });
                }),
            },
          });
          advance();
          return true;
        }}
      />
      <ReasonConfirmDialog
        open={dialog === "resolve"}
        onCancel={() => setDialog(null)}
        title="Resolver esta denúncia?"
        description="Use quando a situação já foi tratada."
        confirmLabel="Resolver"
        confirmVariant="primary"
        loading={pending}
        onConfirm={async (note) => {
          const ok = await resolveAll("resolved", note, openIds);
          if (!ok) return false;
          setDialog(null);
          toast.show("Denúncia resolvida.");
          advance();
          return true;
        }}
      />
      <ReasonConfirmDialog
        open={dialog === "dismiss"}
        onCancel={() => setDialog(null)}
        title="Descartar esta denúncia?"
        description="Nada acontece com a mensagem nem com a pessoa."
        confirmLabel="Descartar"
        loading={pending}
        onConfirm={async (note) => {
          const ok = await resolveAll("dismissed", note, openIds);
          if (!ok) return false;
          setDialog(null);
          const ids = [...openIds];
          toast.show("Denúncia descartada.", {
            action: {
              label: "Desfazer",
              onClick: () =>
                void resolveAll("open", UNDO_NOTE, ids).then((ok2) =>
                  toast.show(ok2 ? "Ação desfeita." : "Não deu para desfazer. Tente de novo.", {
                    variant: ok2 ? "success" : "error",
                  }),
                ),
            },
          });
          advance();
          return true;
        }}
      />
      <ReasonConfirmDialog
        open={dialog === "reopen"}
        onCancel={() => setDialog(null)}
        title="Desfazer esta ação?"
        description="A denúncia volta para a fila de abertas. Para restaurar a mensagem, tirar a suspensão ou reativar a conta, use os botões desta página."
        confirmLabel="Desfazer"
        confirmVariant="primary"
        loading={pending}
        onConfirm={async (note) => {
          const ok = await resolveAll("open", note, closedIds);
          if (!ok) return false;
          setDialog(null);
          toast.show("Ação desfeita.");
          return true;
        }}
      />
      <ReasonConfirmDialog
        open={dialog === "restore"}
        onCancel={() => setDialog(null)}
        title="Restaurar esta mensagem?"
        description="O texto original volta a aparecer para todos na sala."
        confirmLabel="Restaurar"
        confirmVariant="primary"
        withReason={false}
        loading={pending}
        onConfirm={async () => {
          if (!message) return false;
          const result = await run(() =>
            restoreMessageAction({ messageId: message.id, reportIds: [] }),
          );
          if (!result.ok) return false;
          setDialog(null);
          toast.show("Mensagem restaurada.");
          return true;
        }}
      />
    </div>
  );
}
