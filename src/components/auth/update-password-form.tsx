"use client";

import { useActionState, useEffect, useId, useRef } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { PasswordField } from "@/components/ui/password-field";
import { updatePasswordAction } from "@/lib/auth/flows";
import { updatePasswordSchema, type UpdatePasswordField } from "@/lib/validation/auth";
import { IDLE_FORM_STATE, type FormState } from "@/lib/validation/form";

import { FormAlert, FormAnnouncer } from "./auth-card";
import { useValidatedForm } from "./use-validated-form";

const FIELDS: readonly UpdatePasswordField[] = ["password", "confirmPassword"];

/** Estado "link expirado" (auth.md › Redefinir senha). */
export function ExpiredResetLink({ headingLevel = 2 }: { headingLevel?: 1 | 2 }) {
  return (
    <ErrorState
      headingLevel={headingLevel}
      title="Este link não vale mais"
      description="Links de redefinição valem por pouco tempo e só uma vez."
      action={<ButtonLink href="/recuperar-senha">Pedir novo link</ButtonLink>}
    />
  );
}

/** Nova senha + confirmação (auth.md › Redefinir senha). Igualdade só cobrada depois de tocar o 2º campo. */
export function UpdatePasswordForm() {
  const [state, formAction, pending] = useActionState<FormState<UpdatePasswordField>, FormData>(
    updatePasswordAction,
    IDLE_FORM_STATE,
  );
  const [form, bindForm] = useValidatedForm<UpdatePasswordField>({
    schema: updatePasswordSchema,
    fields: FIELDS,
    initialValues: { password: "", confirmPassword: "" },
    state,
  });
  const alertId = useId();
  const doneRef = useRef<HTMLHeadingElement>(null);
  const done = state.status === "success";

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  if (state.code === "expired") return <ExpiredResetLink />;

  if (done) {
    return (
      <div role="status" className="flex flex-col gap-(--bt-space-stack-md)">
        <h2 ref={doneRef} tabIndex={-1} className="type-h3 text-fg">
          Senha alterada. Você já está conectado.
        </h2>
        <ButtonLink href="/inicio" fullWidth>
          Ir para o Início
        </ButtonLink>
      </div>
    );
  }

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
        label="Nova senha"
        name="password"
        autoComplete="new-password"
        help="Mínimo de 8 caracteres."
        value={String(form.values.password)}
        onChange={(event) => form.setValue("password", event.target.value)}
        onBlur={() => form.handleBlur("password")}
        error={form.errors.password}
        readOnly={pending}
      />
      <PasswordField
        label="Repita a nova senha"
        name="confirmPassword"
        autoComplete="new-password"
        value={String(form.values.confirmPassword)}
        onChange={(event) => form.setValue("confirmPassword", event.target.value)}
        onBlur={() => form.handleBlur("confirmPassword")}
        error={form.errors.confirmPassword}
        readOnly={pending}
      />
      <FormAlert id={alertId} message={form.generalMessage} />
      <FormAnnouncer message={form.announcement} />
      <Button type="submit" fullWidth loading={pending}>
        {pending ? "Salvando…" : "Salvar nova senha"}
      </Button>
    </form>
  );
}
