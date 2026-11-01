"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmblemPicker, type EmblemValue } from "@/components/ui/emblem-picker";
import { TextField } from "@/components/ui/text-field";
import { createClassAction, updateClassAction } from "@/lib/admin/class-actions";
import { DEFAULT_EMBLEM, isEmblemColor, isEmblemSymbol } from "@/lib/emblems";

import { useAdminAction } from "./use-admin-action";

const NAME_MAX = 30;

/** Mesmas regras do schema do servidor (turmas.md › Erros do Dialog). */
export function classNameError(name: string): string | null {
  const length = name.trim().length;
  if (length === 0) return "Dê um nome à turma.";
  if (length < 3 || length > NAME_MAX) return "Use de 3 a 30 caracteres.";
  return null;
}

type Props = {
  open: boolean;
  onClose: () => void;
  /** Sem `initial` = Nova turma; com = Editar turma. */
  initial?: { id: string; name: string; symbol: string; color: string };
  onSaved?: (klass: { id: string; name: string }) => void;
};

/** Dialog Nova/Editar turma (turmas.md): nome 3–30 + EmblemPicker. Dados mantidos em erro. */
export function ClassDialog({ open, onClose, initial, onSaved }: Props) {
  const { run, pending, toast } = useAdminAction();
  const [name, setName] = useState(initial?.name ?? "");
  const [emblem, setEmblem] = useState<EmblemValue>({
    symbol: isEmblemSymbol(initial?.symbol) ? initial.symbol : DEFAULT_EMBLEM.symbol,
    color: isEmblemColor(initial?.color) ? initial.color : DEFAULT_EMBLEM.color,
  });
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const editing = Boolean(initial);
  const error = serverError ?? (touched ? classNameError(name) : null);

  function close() {
    if (pending) return;
    if (!editing) {
      setName("");
      setEmblem({ ...DEFAULT_EMBLEM });
    }
    setTouched(false);
    setServerError(null);
    onClose();
  }

  async function submit() {
    setTouched(true);
    if (classNameError(name)) return;
    const payload = { name: name.trim(), symbol: emblem.symbol, color: emblem.color };
    const result = await run(
      () =>
        initial
          ? updateClassAction({ classId: initial.id, ...payload })
          : createClassAction(payload),
      { silentError: true },
    );
    if (!result.ok) {
      if (result.field === "name") setServerError(result.message);
      else toast.show(result.message, { variant: "error" });
      return;
    }
    toast.show(editing ? `${result.data.name} salva.` : `${result.data.name} criada.`);
    onSaved?.(result.data);
    if (!editing) {
      setName("");
      setEmblem({ ...DEFAULT_EMBLEM });
    }
    setTouched(false);
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!pending}
      title={editing ? "Editar turma" : "Nova turma"}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={pending}>
            {editing ? "Salvar" : "Criar turma"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label="Nome da turma"
          value={name}
          maxLength={NAME_MAX}
          showCounter
          autoComplete="off"
          onChange={(event) => {
            setName(event.target.value);
            setServerError(null);
          }}
          onBlur={() => setTouched(true)}
          error={error}
        />
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 type-h3 text-fg">Emblema</legend>
          <EmblemPicker value={emblem} onChange={setEmblem} disabled={pending} />
        </fieldset>
        {editing ? null : (
          <p className="type-caption text-fg-muted">
            O código de convite é gerado automaticamente.
          </p>
        )}
      </form>
    </Dialog>
  );
}

/** Botão "Nova turma" + Dialog. */
export function NewClassButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button iconStart="plus" onClick={() => setOpen(true)}>
        Nova turma
      </Button>
      <ClassDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Botão "Editar turma" + Dialog (aba Configurações e cabeçalho do detalhe). */
export function EditClassButton({
  klass,
}: {
  klass: { id: string; name: string; symbol: string; color: string };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" iconStart="edit" onClick={() => setOpen(true)}>
        Editar turma
      </Button>
      <ClassDialog
        key={`${klass.name}-${klass.symbol}-${klass.color}`}
        open={open}
        onClose={() => setOpen(false)}
        initial={klass}
      />
    </>
  );
}
