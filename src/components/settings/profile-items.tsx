"use client";

import { useId, useState, type FormEvent } from "react";

import { Avatar } from "@/components/ui/avatar";
import { AvatarPicker } from "@/components/ui/avatar-picker";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { ListItemButton } from "@/components/ui/list-item";
import { RadioGroup, type RadioOption } from "@/components/ui/radio-group";
import { TextField } from "@/components/ui/text-field";
import { useProfileUpdate } from "@/hooks/use-profile-update";
import { DISPLAY_NAME_MAX, displayNameSchema, type DailyGoalMinutes } from "@/lib/profile/schema";

/** Nome ⇢ "Editar nome" (perfil-configuracoes.md › Microcopy). */
export function EditNameItem({ displayName }: { displayName: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(displayName);
  const [error, setError] = useState<string | null>(null);
  const { pending, save } = useProfileUpdate();
  const formId = useId();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = displayNameSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Digite um nome.");
      event.currentTarget.querySelector<HTMLInputElement>("input")?.focus();
      return;
    }
    setError(null);
    save(
      { displayName: parsed.data },
      {
        successMessage: "Nome atualizado.",
        onSuccess: () => setOpen(false),
        onFieldError: (result) => setError(result.message),
      },
    );
  }

  return (
    <>
      <ListItemButton
        title="Nome"
        value={<span className="max-w-40 truncate">{displayName}</span>}
        leading={<Icon name="user" />}
        aria-haspopup="dialog"
        onClick={() => {
          setValue(displayName);
          setError(null);
          setOpen(true);
        }}
      />
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        dismissible={!pending}
        title="Editar nome"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button type="submit" form={formId} loading={pending}>
              Salvar
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={onSubmit} noValidate>
          <TextField
            label="Nome de exibição"
            help="Aparece no ranking e no chat."
            placeholder="Ex.: Igor"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={DISPLAY_NAME_MAX}
            showCounter
            autoComplete="nickname"
            error={error}
            data-autofocus=""
          />
        </form>
      </Dialog>
    </>
  );
}

/** Avatar ⇢ "Escolha seu avatar". */
export function EditAvatarItem({ avatarKey }: { avatarKey: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(avatarKey);
  const { pending, save } = useProfileUpdate();

  return (
    <>
      <ListItemButton
        title="Avatar"
        leading={<Avatar avatarKey={avatarKey} size="sm" />}
        aria-haspopup="dialog"
        onClick={() => {
          setValue(avatarKey);
          setOpen(true);
        }}
      />
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        dismissible={!pending}
        title="Escolha seu avatar"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button
              loading={pending}
              onClick={() =>
                save(
                  { avatarKey: value },
                  { successMessage: "Avatar atualizado.", onSuccess: () => setOpen(false) },
                )
              }
            >
              Salvar
            </Button>
          </>
        }
      >
        <AvatarPicker value={value} onValueChange={setValue} disabled={pending} />
      </Dialog>
    </>
  );
}

const GOAL_OPTIONS: ReadonlyArray<RadioOption<"5" | "10" | "15">> = [
  { value: "5", label: <GoalLabel visible="5 min · Leve" spoken="5 minutos por dia, leve" /> },
  {
    value: "10",
    label: <GoalLabel visible="10 min · Regular" spoken="10 minutos por dia, regular" />,
  },
  {
    value: "15",
    label: <GoalLabel visible="15 min · Puxado" spoken="15 minutos por dia, puxado" />,
  },
];

function GoalLabel({ visible, spoken }: { visible: string; spoken: string }) {
  return (
    <>
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">{spoken}</span>
    </>
  );
}

/** Meta diária ⇢ RadioGroup 5/10/15 (mesmos textos do onboarding). */
export function EditGoalItem({ dailyGoalMinutes }: { dailyGoalMinutes: DailyGoalMinutes }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<"5" | "10" | "15">(
    String(dailyGoalMinutes) as "5" | "10" | "15",
  );
  const { pending, save } = useProfileUpdate();

  return (
    <>
      <ListItemButton
        title="Meta diária"
        value={`${dailyGoalMinutes} min`}
        leading={<Icon name="timer" />}
        aria-haspopup="dialog"
        onClick={() => {
          setValue(String(dailyGoalMinutes) as "5" | "10" | "15");
          setOpen(true);
        }}
      />
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        dismissible={!pending}
        title="Meta diária"
        description="Você pode mudar quando quiser."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button
              loading={pending}
              onClick={() =>
                save(
                  { dailyGoalMinutes: value },
                  {
                    successMessage: "Meta atualizada. Vale a partir de hoje.",
                    onSuccess: () => setOpen(false),
                  },
                )
              }
            >
              Salvar
            </Button>
          </>
        }
      >
        <RadioGroup
          name="meta-diaria"
          legend="Minutos por dia"
          hideLegend
          options={GOAL_OPTIONS}
          value={value}
          onValueChange={setValue}
          disabled={pending}
        />
      </Dialog>
    </>
  );
}
