"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { InlineAlert } from "@/components/ui/inline-alert";
import { RadioGroup } from "@/components/ui/radio-group";
import { moveUsersAction, deleteUserAction, setRoleAction } from "@/lib/admin/people-actions";
import type { PersonActionRules } from "@/lib/admin/rules";

import { ActionButton } from "./action-button";
import { ReasonConfirmDialog } from "./reason-confirm-dialog";
import { SelectField } from "./select-field";
import { useAdminAction } from "./use-admin-action";
import { UserModerationActions } from "./user-moderation-actions";

type Props = {
  person: {
    id: string;
    name: string;
    role: "student" | "admin";
    classId: string | null;
    className: string | null;
  };
  classes: readonly { id: string; name: string }[];
  rules: PersonActionRules;
};

/** Ações do detalhe de Pessoas (pessoas.md › Ações). Cada uma com Dialog/ConfirmDialog e Toast específico. */
export function PersonActions({ person, classes, rules }: Props) {
  const router = useRouter();
  const { run, pending, toast } = useAdminAction();
  const [dialog, setDialog] = useState<null | "move" | "remove" | "role" | "delete">(null);
  const [target, setTarget] = useState("");
  const [role, setRole] = useState<"student" | "admin">(person.role);
  const destinations = classes.filter((c) => c.id !== person.classId);

  /** `reason` só nas ações do Dialog; o "Desfazer" do Toast vai sem motivo. */
  async function move(classId: string | null, reason?: string): Promise<boolean> {
    const fromUndo = reason === undefined;
    const result = await run(() =>
      moveUsersAction({ userIds: [person.id], classId, ...(reason ? { reason } : {}) }),
    );
    if (!result.ok) return false;
    if (fromUndo) {
      toast.show("Ação desfeita.");
      return true;
    }
    const previous = person.classId;
    const undo = { label: "Desfazer", onClick: () => void move(previous) };
    if (classId) {
      const name = classes.find((c) => c.id === classId)?.name ?? "turma";
      toast.show(`${person.name} agora está na ${name}.`, { action: undo });
    } else {
      toast.show(`${person.name} saiu da ${person.className ?? "turma"}.`, { action: undo });
    }
    return true;
  }

  return (
    <div className="flex flex-col gap-3">
      <ActionButton
        label="Mover de turma"
        rule={rules.moveClass}
        glyph="users"
        onClick={() => setDialog("move")}
      />
      <ActionButton
        label="Remover da turma"
        rule={rules.removeFromClass}
        glyph="close"
        onClick={() => setDialog("remove")}
      />
      <ActionButton
        label="Mudar papel"
        rule={rules.setRole}
        glyph="shield"
        onClick={() => setDialog("role")}
      />
      <UserModerationActions
        user={{ id: person.id, name: person.name }}
        rules={{
          suspend: rules.suspend,
          liftSuspension: rules.liftSuspension,
          ban: rules.ban,
          unban: rules.unban,
        }}
      />
      <ActionButton
        label="Excluir conta"
        rule={rules.deleteAccount}
        glyph="trash"
        variant="danger"
        onClick={() => setDialog("delete")}
      />

      <ReasonConfirmDialog
        open={dialog === "move"}
        onCancel={() => setDialog(null)}
        title={`Mover ${person.name} para outra turma`}
        confirmLabel="Mover"
        confirmVariant="primary"
        reasonOptional
        loading={pending}
        extraValid={target !== ""}
        onConfirm={async (reason) => {
          const ok = await move(target, reason);
          if (ok) {
            setDialog(null);
            setTarget("");
          }
          return ok;
        }}
      >
        <SelectField
          label="Turma de destino"
          placeholder="Selecionar turma"
          options={destinations.map((c) => ({ value: c.id, label: c.name }))}
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          help={
            person.className
              ? `Turma atual: ${person.className}.`
              : "A pessoa ainda não está em turma."
          }
        />
      </ReasonConfirmDialog>

      <ReasonConfirmDialog
        open={dialog === "remove"}
        onCancel={() => setDialog(null)}
        title={`Remover ${person.name} da ${person.className ?? "turma"}?`}
        description="A pessoa sai do ranking e do chat da turma. O XP dela continua."
        confirmLabel="Remover"
        reasonOptional
        loading={pending}
        onConfirm={async (reason) => {
          const ok = await move(null, reason);
          if (ok) setDialog(null);
          return ok;
        }}
      />

      <ReasonConfirmDialog
        open={dialog === "role"}
        onCancel={() => {
          setRole(person.role);
          setDialog(null);
        }}
        title={`Mudar o papel de ${person.name}?`}
        confirmLabel="Salvar papel"
        confirmVariant="primary"
        reasonOptional
        loading={pending}
        extraValid={role !== person.role}
        onConfirm={async (reason) => {
          const result = await run(() => setRoleAction({ userId: person.id, role, reason }));
          if (!result.ok) return false;
          setDialog(null);
          toast.show(
            role === "admin" ? `${person.name} agora é admin.` : `${person.name} agora é aluno.`,
          );
          return true;
        }}
      >
        <RadioGroup
          name="papel"
          legend="Papel"
          layout="inline"
          options={[
            { value: "student", label: "Aluno" },
            { value: "admin", label: "Admin" },
          ]}
          value={role}
          onValueChange={setRole}
        />
        {role === "admin" && person.role !== "admin" ? (
          <InlineAlert variant="warning">
            Admins veem dados de todas as pessoas e podem moderar o chat.
          </InlineAlert>
        ) : null}
      </ReasonConfirmDialog>

      <ReasonConfirmDialog
        open={dialog === "delete"}
        onCancel={() => setDialog(null)}
        title={`Excluir a conta de ${person.name}?`}
        description='O perfil e o progresso são apagados e as mensagens aparecem como "usuário removido". Não dá para desfazer.'
        confirmLabel="Excluir conta"
        reasonOptional
        typedConfirmation={{ label: `Digite ${person.name} para confirmar`, expected: person.name }}
        loading={pending}
        onConfirm={async (reason) => {
          const result = await run(() =>
            deleteUserAction({ userId: person.id, confirmName: person.name, reason }),
          );
          if (!result.ok) return false;
          setDialog(null);
          toast.show("Conta excluída.");
          router.push("/admin/pessoas");
          return true;
        }}
      />
    </div>
  );
}
