"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { TextField } from "@/components/ui/text-field";
import { requestPasswordResetAction } from "@/lib/auth/flows";
import { passwordResetRequestSchema, type PasswordResetField } from "@/lib/validation/auth";
import { IDLE_FORM_STATE, type FormState } from "@/lib/validation/form";

import { AUTH_LINK_CLASSES, FormAlert, FormAnnouncer } from "./auth-card";
import { useValidatedForm } from "./use-validated-form";

const FIELDS: readonly PasswordResetField[] = ["email"];

/**
 * Pedido do link de redefinição (auth.md › Recuperar senha) — só renderizado com
 * `PASSWORD_RECOVERY_EMAIL_ENABLED = true`. Depois do envio, SEMPRE a mesma confirmação neutra (SR-FE-10).
 */
export function PasswordResetForm() {
  const [state, formAction, pending] = useActionState<FormState<PasswordResetField>, FormData>(
    requestPasswordResetAction,
    IDLE_FORM_STATE,
  );
  const [form, bindForm] = useValidatedForm<PasswordResetField>({
    schema: passwordResetRequestSchema,
    fields: FIELDS,
    initialValues: { email: state.values?.email ?? "" },
    state,
  });
  const alertId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const done = state.status === "success";

  useEffect(() => {
    if (done) titleRef.current?.focus();
  }, [done]);

  if (done) {
    return (
      <div role="status" className="flex flex-col gap-(--bt-space-stack-md)">
        <h2 ref={titleRef} tabIndex={-1} className="flex items-center gap-2 type-h3 text-fg">
          <Icon name="mail" />
          Pronto!
        </h2>
        <p className="type-body text-fg">
          Se houver uma conta com {state.values?.email ?? "esse e-mail"}, você vai receber um link
          em alguns minutos. Veja também a caixa de spam.
        </p>
        <Link href="/entrar" className={AUTH_LINK_CLASSES}>
          Voltar para Entrar
        </Link>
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
      <TextField
        label="E-mail"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="voce@exemplo.com"
        value={String(form.values.email)}
        onChange={(event) => form.setValue("email", event.target.value)}
        onBlur={() => form.handleBlur("email")}
        error={form.errors.email}
        readOnly={pending}
      />
      <FormAlert id={alertId} message={form.generalMessage} />
      <FormAnnouncer message={form.announcement} />
      <Button type="submit" fullWidth loading={pending}>
        {pending ? "Enviando…" : "Enviar link"}
      </Button>
      <Link href="/entrar" className={AUTH_LINK_CLASSES}>
        Voltar para Entrar
      </Link>
    </form>
  );
}
