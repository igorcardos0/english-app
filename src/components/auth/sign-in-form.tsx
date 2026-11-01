"use client";

import Link from "next/link";
import { useActionState, useId } from "react";

import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { signInAction } from "@/lib/auth/flows";
import { signInSchema, type SignInField } from "@/lib/validation/auth";
import { IDLE_FORM_STATE, type FormState } from "@/lib/validation/form";

import { AUTH_LINK_CLASSES, FormAlert, FormAnnouncer } from "./auth-card";
import { useValidatedForm } from "./use-validated-form";

const FIELDS: readonly SignInField[] = ["email", "password"];

/** Formulário de Entrar (auth.md › Entrar). `voltar` já validado pela página (o servidor valida de novo). */
export function SignInForm({ voltar }: { voltar: string | null }) {
  const [state, formAction, pending] = useActionState<FormState<SignInField>, FormData>(
    signInAction,
    IDLE_FORM_STATE,
  );
  const [form, bindForm] = useValidatedForm<SignInField>({
    schema: signInSchema,
    fields: FIELDS,
    initialValues: { email: state.values?.email ?? "", password: "", voltar: voltar ?? "" },
    state,
  });
  const alertId = useId();

  return (
    <form
      ref={bindForm}
      action={formAction}
      onSubmit={form.handleSubmit}
      noValidate
      aria-describedby={alertId}
      className="flex flex-col gap-(--bt-space-stack-md)"
    >
      {voltar ? <input type="hidden" name="voltar" value={voltar} /> : null}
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
      <div className="flex flex-col gap-1">
        <PasswordField
          label="Senha"
          name="password"
          autoComplete="current-password"
          value={String(form.values.password)}
          onChange={(event) => form.setValue("password", event.target.value)}
          onBlur={() => form.handleBlur("password")}
          error={form.errors.password}
          readOnly={pending}
        />
        <div className="flex justify-end">
          <Link href="/recuperar-senha" className={AUTH_LINK_CLASSES}>
            Esqueci minha senha
          </Link>
        </div>
      </div>
      <FormAlert id={alertId} message={form.generalMessage} />
      <FormAnnouncer message={form.announcement} />
      <Button type="submit" fullWidth loading={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <p className="type-body text-fg-muted">
        Ainda não tem conta?{" "}
        <Link href="/cadastrar" className={AUTH_LINK_CLASSES}>
          Criar conta grátis
        </Link>
      </p>
    </form>
  );
}
