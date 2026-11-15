"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { setPublishedAction } from "@/lib/admin/content-actions";

import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { useAdminAction } from "./use-admin-action";

type Entity = "level" | "stage" | "word" | "sentence";

const UNPUBLISH_TEXT: Record<Entity, string> = {
  level:
    "Alunos que estão nesta etapa pulam para a próxima disponível. O progresso já feito é mantido.",
  stage:
    "Alunos que estão nesta etapa pulam para a próxima disponível. O progresso já feito é mantido.",
  word: "A palavra sai dos jogos e das revisões.",
  sentence: "A frase sai do Ordene a frase.",
};

/**
 * Publicar / Despublicar (conteudo.md): ConfirmDialog com a consequência; `admin_set_published` (auditado pelo
 * trigger), com "Motivo (opcional)" → `p_reason`. O nome do item completa o rótulo só para leitor
 * de tela (o texto visível vem primeiro — sem label-content-name-mismatch).
 */
export function PublishToggle({
  entity,
  id,
  published,
  itemName,
  size = "sm",
}: {
  entity: Entity;
  id: string;
  published: boolean;
  itemName: string;
  size?: "sm" | "md";
}) {
  const { run, pending, toast } = useAdminAction();
  const [open, setOpen] = useState(false);
  const verb = published ? "Despublicar" : "Publicar";
  return (
    <>
      <Button
        variant={published ? "secondary" : "primary"}
        size={size}
        iconStart={published ? "eye-off" : "eye"}
        onClick={() => setOpen(true)}
      >
        {verb}
        <span className="sr-only"> {itemName}</span>
      </Button>
      <ReasonConfirmDialog
        open={open}
        onCancel={() => setOpen(false)}
        title={`${verb} ${itemName}?`}
        description={published ? UNPUBLISH_TEXT[entity] : "Os alunos passam a ver este conteúdo."}
        confirmLabel={verb}
        confirmVariant={published ? "danger" : "primary"}
        reasonOptional
        loading={pending}
        onConfirm={async (reason) => {
          const result = await run(() =>
            setPublishedAction({ entity, id, published: !published, reason }),
          );
          if (!result.ok) return false;
          setOpen(false);
          toast.show(published ? `${itemName} despublicado.` : `${itemName} publicado.`);
          return true;
        }}
      />
    </>
  );
}
