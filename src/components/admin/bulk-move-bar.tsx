"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { moveUsersAction } from "@/lib/admin/people-actions";

import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { SelectField } from "./select-field";
import { useAdminAction } from "./use-admin-action";

/**
 * Barra de ações em lote (README › Seleção em lote): fixa no rodapé, "{n} selecionados" anunciado (`role="status"`),
 * "Mover para turma" / "Remover da turma" / "Limpar seleção". `admin_move_users` aceita até 200 por vez.
 */
export function BulkMoveBar({
  selectedIds,
  classes,
  onClear,
  noun = "pessoas",
  excludeClassId,
}: {
  selectedIds: readonly string[];
  classes: readonly { id: string; name: string }[];
  onClear: () => void;
  noun?: "pessoas" | "alunos";
  excludeClassId?: string;
}) {
  const { run, pending, toast } = useAdminAction();
  const [target, setTarget] = useState("");
  const [dialog, setDialog] = useState<null | "move" | "remove">(null);
  const count = selectedIds.length;
  const targetName = classes.find((c) => c.id === target)?.name ?? "";
  const options = classes.filter((c) => c.id !== excludeClassId);

  if (count === 0) return null;

  async function apply(classId: string | null, reason: string) {
    const result = await run(() => moveUsersAction({ userIds: [...selectedIds], classId, reason }));
    if (!result.ok) return false;
    setDialog(null);
    toast.show(
      classId
        ? `${result.data.moved} ${noun === "alunos" ? "alunos movidos" : "pessoas movidas"} para ${targetName}.`
        : `${result.data.moved} ${noun === "alunos" ? "alunos removidos" : "pessoas removidas"} da turma.`,
    );
    onClear();
    setTarget("");
    return true;
  }

  return (
    <div className="sticky bottom-0 z-(--bt-z-sticky) -mx-gutter border-t-(length:--bt-border-width-default) border-default bg-surface px-gutter py-3 pb-[calc(env(safe-area-inset-bottom)+var(--bt-space-3))] shadow-pixel-md lg:mx-0 lg:rounded-md">
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <p role="status" className="type-label text-fg md:mb-3">
          {count}{" "}
          {noun === "alunos"
            ? count === 1
              ? "aluno selecionado"
              : "alunos selecionados"
            : count === 1
              ? "selecionado"
              : "selecionados"}
        </p>
        <SelectField
          label="Mover para turma"
          placeholder="Selecionar turma"
          options={options.map((c) => ({ value: c.id, label: c.name }))}
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          className="md:w-56"
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!target || count > 200} onClick={() => setDialog("move")}>
            {noun === "alunos" ? "Mover alunos" : "Mover"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            iconStart="trash"
            onClick={() => setDialog("remove")}
          >
            Remover da turma
          </Button>
          <Button size="sm" variant="ghost" onClick={onClear}>
            Limpar seleção
          </Button>
        </div>
      </div>
      {count > 200 ? (
        <p className="mt-2 type-caption text-fg-danger">Selecione no máximo 200 de cada vez.</p>
      ) : null}

      <ReasonConfirmDialog
        open={dialog === "move"}
        onCancel={() => setDialog(null)}
        title={`Mover ${count} ${noun} para ${targetName}?`}
        description="Quem já está em outra turma sai dela; o XP continua."
        confirmLabel="Mover"
        confirmVariant="primary"
        reasonOptional
        loading={pending}
        onConfirm={(reason) => apply(target, reason)}
      />
      <ReasonConfirmDialog
        open={dialog === "remove"}
        onCancel={() => setDialog(null)}
        title={`Remover ${count} ${noun} da turma?`}
        description="As pessoas saem do ranking e do chat da turma. O XP delas continua."
        confirmLabel="Remover"
        reasonOptional
        loading={pending}
        onConfirm={(reason) => apply(null, reason)}
      />
    </div>
  );
}
