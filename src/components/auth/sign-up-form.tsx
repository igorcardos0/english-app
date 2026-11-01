"use client";

import Link from "next/link";
import { useActionState, useId } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { signUpAction } from "@/lib/auth/flows";
import { TERMS_VERSION } from "@/lib/legal/types";
import { signUpSchema, type SignUpField } from "@/lib/validation/auth";
import { IDLE_FORM_STATE, type FormState } from "@/lib/validation/form";

import { AUTH_LINK_CLASSES, FormAlert, FormAnnouncer } from "./auth-card";
import { useValidatedForm } from "./use-validated-form";

const FIELDS: readonly SignUpField[] = ["email", "password", "termsAccepted", "adultConfirmed"];

const LEGAL_LINK_CLASSES = "font-bold text-fg-link underline";

/**
 * Cadastro (auth.md › Cadastrar): e-mail, senha e DUAS caixas não pré-marcadas (Termos/Privacidade e 18+ — SR-FE-29,
 * D-A9). O botão só habilita com as duas marcadas; o servidor recusa sem elas de qualquer jeito.
 * `codigo`/`foco` vêm da landing e seguem até o passo 4 do onboarding.
 */
export function SignUpForm({ codigo, foco }: { codigo: string | null; foco: boolean }) {
  const [state, formAction, pending] = useActionState<FormState<SignUpField>, FormData>(
    signUpAction,
    IDLE_FORM_STATE,
  );
  const [form, bindForm] = useValidatedForm<SignUpField>({
    schema: signUpSchema,
    fields: FIELDS,
    initialValues: {
      email: state.values?.email ?? "",
      password: "",
      termsAccepted: false,
      adultConfirmed: false,
      codigo: codigo ?? "",
      foco: foco ? "codigo" : "",
    },
    state,
  });
  const alertId = useId();
  const canSubmit = form.values.termsAccepted === true && form.values.adultConfirmed === true;

  return (
    <form
      ref={bindForm}
      action={formAction}
      onSubmit={form.handleSubmit}
      noValidate
      aria-describedby={alertId}
      className="flex flex-col gap-(--bt-space-stack-md)"
    >
      {codigo ? <input type="hidden" name="codigo" value={codigo} /> : null}
      {foco ? <input type="hidden" name="foco" value="codigo" /> : null}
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
      <PasswordField
        label="Senha"
        name="password"
        autoComplete="new-password"
        help="Mínimo de 8 caracteres."
        value={String(form.values.password)}
        onChange={(event) => form.setValue("password", event.target.value)}
        onBlur={() => form.handleBlur("password")}
        error={form.errors.password}
        readOnly={pending}
      />
      <div className="flex flex-col gap-1">
        <Checkbox
          name="termsAccepted"
          checked={form.values.termsAccepted === true}
          onChange={(event) => form.setValue("termsAccepted", event.target.checked)}
          error={form.errors.termsAccepted}
          disabled={pending}
          label={
            <>
              Li e aceito os{" "}
              <Link href="/termos" target="_blank" rel="noopener" className={LEGAL_LINK_CLASSES}>
                Termos de uso
                <span className="sr-only"> (abre em nova aba)</span>
              </Link>{" "}
              e a{" "}
              <Link
                href="/privacidade"
                target="_blank"
                rel="noopener"
                className={LEGAL_LINK_CLASSES}
              >
                Política de privacidade
                <span className="sr-only"> (abre em nova aba)</span>
              </Link>
              .
            </>
          }
          help={`Versão ${TERMS_VERSION}.`}
        />
        <Checkbox
          name="adultConfirmed"
          checked={form.values.adultConfirmed === true}
          onChange={(event) => form.setValue("adultConfirmed", event.target.checked)}
          error={form.errors.adultConfirmed}
          disabled={pending}
          label="Tenho 18 anos ou mais."
        />
      </div>
      <FormAlert id={alertId} message={form.generalMessage} />
      <FormAnnouncer message={form.announcement} />
      <div className="flex flex-col gap-2">
        <Button
          type="submit"
          fullWidth
          loading={pending}
          disabled={!canSubmit}
          aria-describedby={canSubmit ? undefined : `${alertId}-motivo`}
        >
          {pending ? "Criando conta…" : "Criar conta grátis"}
        </Button>
        {canSubmit ? null : (
          <p id={`${alertId}-motivo`} className="type-body-sm text-fg-muted">
            Marque as duas caixas para criar a conta.
          </p>
        )}
      </div>
      <p className="type-body text-fg-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className={AUTH_LINK_CLASSES}>
          Entrar
        </Link>
      </p>
    </form>
  );
}
