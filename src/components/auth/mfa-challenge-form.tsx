"use client";

import { useActionState, useId } from "react";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { signOutAction } from "@/lib/auth/actions";
import { verifyMfaAction } from "@/lib/auth/flows";
import { verifyMfaSchema, type VerifyMfaField } from "@/lib/validation/auth";
import { IDLE_FORM_STATE, type FormState } from "@/lib/validation/form";

import { FormAlert, FormAnnouncer } from "./auth-card";
import { useValidatedForm } from "./use-validated-form";

const FIELDS: readonly VerifyMfaField[] = ["code"];

/** Campo de código TOTP: 6 dígitos, aceita colar; não envia sozinho ao completar (auth.md › MFA). */
export function TotpCodeInput({
  value,
  onChange,
  onBlur,
  error,
  readOnly,
  label = "Código de 6 dígitos",
  name = "code",
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  readOnly?: boolean;
  label?: string;
  name?: string;
  autoFocus?: boolean;
}) {
  return (
    <TextField
      label={label}
      name={name}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]*"
      maxLength={9}
      spellCheck={false}
      // Tela de um campo só (auth.md › Desafio: "Campo vazio, focado").
      autoFocus={autoFocus}
      className="[&_input]:text-center [&_input]:type-number-lg [&_input]:tracking-[0.3em]"
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/[^\d ]/g, ""))}
      onBlur={onBlur}
      error={error}
      readOnly={readOnly}
    />
  );
}

/** Desafio da verificação em duas etapas no login do admin (auth.md › Desafio). */
export function MfaChallengeForm({ voltar }: { voltar: string | null }) {
  const [state, formAction, pending] = useActionState<FormState<VerifyMfaField>, FormData>(
    verifyMfaAction,
    IDLE_FORM_STATE,
  );
  const [form, bindForm] = useValidatedForm<VerifyMfaField>({
    schema: verifyMfaSchema,
    fields: FIELDS,
    initialValues: { code: "", voltar: voltar ?? "" },
    state,
  });
  const alertId = useId();

  return (
    <div className="flex flex-col gap-(--bt-space-stack-md)">
      <form
        ref={bindForm}
        action={formAction}
        onSubmit={form.handleSubmit}
        noValidate
        aria-describedby={alertId}
        className="flex flex-col gap-(--bt-space-stack-md)"
      >
        {voltar ? <input type="hidden" name="voltar" value={voltar} /> : null}
        <TotpCodeInput
          autoFocus
          value={String(form.values.code)}
          onChange={(value) => form.setValue("code", value)}
          onBlur={() => form.handleBlur("code")}
          error={form.errors.code}
          readOnly={pending}
        />
        <FormAlert id={alertId} message={form.generalMessage} />
        <FormAnnouncer message={form.announcement} />
        <Button type="submit" fullWidth loading={pending}>
          {pending ? "Verificando…" : "Verificar"}
        </Button>
      </form>
      <form action={signOutAction}>
        <Button type="submit" variant="ghost" fullWidth disabled={pending}>
          Usar outra conta
        </Button>
      </form>
    </div>
  );
}
