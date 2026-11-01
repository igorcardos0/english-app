"use client";

import { useActionState, useId } from "react";

import { FormAlert, FormAnnouncer } from "@/components/auth/auth-card";
import { useValidatedForm } from "@/components/auth/use-validated-form";
import { Button, ButtonLink } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { deleteAccountAction } from "@/lib/account/actions";
import {
  DELETE_CONFIRMATION_WORD,
  deleteAccountSchema,
  type DeleteAccountField,
} from "@/lib/validation/auth";
import { IDLE_FORM_STATE, type FormState } from "@/lib/validation/form";

const FIELDS: readonly DeleteAccountField[] = ["password", "confirmation"];

/**
 * Senha atual + "EXCLUIR" (perfil-configuracoes.md › Excluir conta). O botão só habilita com a confirmação exata;
 * sem ConfirmDialog extra (a confirmação digitada já é a barreira). Durante o envio, nada mais é clicável.
 */
export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState<FormState<DeleteAccountField>, FormData>(
    deleteAccountAction,
    IDLE_FORM_STATE,
  );
  const [form, bindForm] = useValidatedForm<DeleteAccountField>({
    schema: deleteAccountSchema,
    fields: FIELDS,
    initialValues: { password: "", confirmation: "" },
    state,
  });
  const alertId = useId();
  const reasonId = useId();
  const confirmed = form.values.confirmation === DELETE_CONFIRMATION_WORD;

  return (
    <form
      ref={bindForm}
      action={formAction}
      onSubmit={form.handleSubmit}
      noValidate
      aria-describedby={alertId}
      className="flex flex-col gap-(--bt-space-stack-md)"
    >
      <PasswordField
        label="Senha atual"
        name="password"
        autoComplete="current-password"
        value={String(form.values.password)}
        onChange={(event) => form.setValue("password", event.target.value)}
        onBlur={() => form.handleBlur("password")}
        error={form.errors.password}
        readOnly={pending}
      />
      <TextField
        label={`Para confirmar, digite ${DELETE_CONFIRMATION_WORD}`}
        name="confirmation"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        value={String(form.values.confirmation)}
        onChange={(event) => form.setValue("confirmation", event.target.value)}
        onBlur={() => form.handleBlur("confirmation")}
        error={form.errors.confirmation}
        readOnly={pending}
      />
      <FormAlert id={alertId} message={form.generalMessage} />
      <FormAnnouncer message={form.announcement} />
      <div className="flex flex-col gap-2">
        <Button
          type="submit"
          variant="danger"
          fullWidth
          loading={pending}
          disabled={!confirmed}
          aria-describedby={confirmed ? undefined : reasonId}
        >
          {pending ? "Excluindo…" : "Excluir minha conta"}
        </Button>
        {confirmed ? null : (
          <p id={reasonId} className="type-body-sm text-fg-muted">
            Digite {DELETE_CONFIRMATION_WORD} para habilitar.
          </p>
        )}
        {pending ? (
          <Button variant="ghost" fullWidth disabled>
            Cancelar
          </Button>
        ) : (
          <ButtonLink href="/perfil/configuracoes" variant="ghost" fullWidth>
            Cancelar
          </ButtonLink>
        )}
      </div>
    </form>
  );
}
