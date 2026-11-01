"use server";

import { redirect } from "next/navigation";

import { hasRecoverySession } from "@/lib/account/recovery-session";
import { isRateLimitError, translateAuthError } from "@/lib/auth/auth-errors";
import { AUTH_CALLBACK_PATH, PASSWORD_RECOVERY_EMAIL_ENABLED } from "@/lib/auth/config";
import { getSessionUser, requireUser } from "@/lib/auth/dal";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { parseClassCode } from "@/lib/classes/schema";
import { getPublicEnv } from "@/lib/env";
import { TERMS_VERSION } from "@/lib/legal/types";
import { createClient } from "@/lib/supabase/server";
import {
  passwordResetRequestSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
  verifyMfaSchema,
  type PasswordResetField,
  type SignInField,
  type SignUpField,
  type UpdatePasswordField,
  type VerifyMfaField,
} from "@/lib/validation/auth";
import {
  formDataToObject,
  nextAttempt,
  zodFieldErrors,
  type FieldErrors,
  type FormState,
} from "@/lib/validation/form";

/**
 * Server Actions dos fluxos de conta (auth.md). Todas recebem `(estadoAnterior, FormData)` para `useActionState`
 * (funcionam sem JavaScript até o envio), validam com o mesmo schema Zod `.strict()` do cliente e devolvem só
 * mensagens traduzidas (SR-FE-27). Entrar, cadastrar e recuperar são públicas; as demais exigem sessão.
 * `redirect()` fica sempre fora de `try/catch` (ele lança para o Next).
 */

const RECOVERY_UNAVAILABLE =
  "A recuperação de senha por e-mail ainda não está disponível. Fale com o administrador.";

/** E-mail digitado (para repor o campo quando não há JavaScript); nunca a senha. */
function typedEmail(formData: FormData): string {
  const value = formData.get("email");
  return typeof value === "string" ? value.trim().slice(0, 254) : "";
}

function invalid<F extends string>(
  attempt: number,
  error: Parameters<typeof zodFieldErrors>[0],
  values?: Partial<Record<F, string>>,
): FormState<F> {
  return {
    status: "error",
    attempt,
    fieldErrors: zodFieldErrors(error) as FieldErrors<F>,
    ...(values ? { values } : {}),
  };
}

function siteUrl(path: string): string {
  return `${getPublicEnv().NEXT_PUBLIC_SITE_URL}${path}`;
}

// ---------------------------------------------------------------------------------------------
// Entrar
// ---------------------------------------------------------------------------------------------

/** Login por e-mail e senha. Admin com TOTP verificado → `/entrar/verificacao`. Falha → mensagem neutra (SR-FE-10). */
export async function signInAction(
  previous: FormState<SignInField>,
  formData: FormData,
): Promise<FormState<SignInField>> {
  const attempt = nextAttempt(previous);
  const values = { email: typedEmail(formData) };
  const parsed = signInSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(attempt, parsed.error, values);

  const { email, password, voltar } = parsed.data;
  let needsMfa = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return {
        status: "error",
        attempt,
        message: translateAuthError(error, "signIn").message,
        focus: "password",
        reset: ["password"],
        values,
      };
    }
    const { data: factors } = await supabase.auth.mfa.listFactors();
    needsMfa = (factors?.totp ?? []).some((factor) => factor.status === "verified");
  } catch {
    return {
      status: "error",
      attempt,
      message: translateAuthError({ name: "AuthRetryableFetchError" }, "signIn").message,
      values,
    };
  }

  const destination = safeRedirectPath(voltar);
  redirect(
    needsMfa ? `/entrar/verificacao?voltar=${encodeURIComponent(destination)}` : destination,
  );
}

/** Desafio TOTP depois da senha (aal1 → aal2). "Usar outra conta" usa `signOutAction`. */
export async function verifyMfaAction(
  previous: FormState<VerifyMfaField>,
  formData: FormData,
): Promise<FormState<VerifyMfaField>> {
  await requireUser();
  const attempt = nextAttempt(previous);
  const parsed = verifyMfaSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(attempt, parsed.error);

  const { code, voltar } = parsed.data;
  try {
    const supabase = await createClient();
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    const factor = (factors?.totp ?? []).find((item) => item.status === "verified");
    if (listError || !factor) {
      const translated = translateAuthError(listError ?? { code: "mfa_factor_not_found" }, "mfa");
      return { status: "error", attempt, message: translated.message };
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (error) {
      const translated = translateAuthError(error, "mfa");
      return translated.field === "code"
        ? {
            status: "error",
            attempt,
            fieldErrors: { code: translated.message },
            focus: "code",
            reset: ["code"],
          }
        : { status: "error", attempt, message: translated.message, reset: ["code"] };
    }
  } catch {
    return {
      status: "error",
      attempt,
      message: translateAuthError({ name: "AuthRetryableFetchError" }, "mfa").message,
    };
  }

  redirect(safeRedirectPath(voltar));
}

// ---------------------------------------------------------------------------------------------
// Cadastrar
// ---------------------------------------------------------------------------------------------

function onboardingPath(codigo: string | undefined, foco: "codigo" | undefined): string {
  const code = parseClassCode(codigo);
  if (code) return `/onboarding?codigo=${encodeURIComponent(code)}`;
  if (foco === "codigo") return "/onboarding?foco=codigo";
  return "/onboarding";
}

/**
 * Cadastro (modelo.md §15): exige as duas caixas (Termos/Privacidade e 18+) também aqui no servidor (SR-FE-29) e
 * envia `terms_version` + `adult_confirmed: true` (boolean) no metadata. Confirmação de e-mail desligada (D-A2):
 * com sessão → onboarding; sem sessão (se religarem a confirmação) → `/verificar-email`.
 * E-mail já cadastrado → mensagem neutra (não diz que a conta existe).
 */
export async function signUpAction(
  previous: FormState<SignUpField>,
  formData: FormData,
): Promise<FormState<SignUpField>> {
  const attempt = nextAttempt(previous);
  const values = { email: typedEmail(formData) };
  const parsed = signUpSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(attempt, parsed.error, values);

  const { email, password, codigo, foco } = parsed.data;
  let hasSession = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: siteUrl(AUTH_CALLBACK_PATH),
        data: { terms_version: TERMS_VERSION, adult_confirmed: true },
      },
    });
    if (error) {
      const translated = translateAuthError(error, "signUp");
      if (translated.field === "email" || translated.field === "password") {
        return {
          status: "error",
          attempt,
          fieldErrors: { [translated.field]: translated.message },
          focus: translated.field,
          values,
        };
      }
      return { status: "error", attempt, message: translated.message, values };
    }
    hasSession = Boolean(data.session);
  } catch {
    return {
      status: "error",
      attempt,
      message: translateAuthError({ name: "AuthRetryableFetchError" }, "signUp").message,
      values,
    };
  }

  redirect(hasSession ? onboardingPath(codigo, foco) : "/verificar-email");
}

// ---------------------------------------------------------------------------------------------
// Recuperar e redefinir senha
// ---------------------------------------------------------------------------------------------

/**
 * Pedido do link de redefinição. Desligado enquanto não há SMTP próprio (`PASSWORD_RECOVERY_EMAIL_ENABLED`).
 * Ligado: responde SEMPRE a mesma confirmação neutra, exista ou não a conta (SR-FE-10); só o limite de envio aparece.
 */
export async function requestPasswordResetAction(
  previous: FormState<PasswordResetField>,
  formData: FormData,
): Promise<FormState<PasswordResetField>> {
  const attempt = nextAttempt(previous);
  if (!PASSWORD_RECOVERY_EMAIL_ENABLED) {
    return { status: "error", attempt, message: RECOVERY_UNAVAILABLE };
  }
  const values = { email: typedEmail(formData) };
  const parsed = passwordResetRequestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(attempt, parsed.error, values);

  const { email } = parsed.data;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: siteUrl(`${AUTH_CALLBACK_PATH}?next=/redefinir-senha`),
    });
    // Só o limite de envio é mostrado; qualquer outro erro cai na confirmação neutra.
    if (error && isRateLimitError(error)) {
      return {
        status: "error",
        attempt,
        message: translateAuthError(error, "passwordReset").message,
        values,
      };
    }
  } catch {
    // Mesmo sem resposta do Auth a tela é a neutra (nada a revelar).
  }
  return { status: "success", attempt, values: { email } };
}

/** Nova senha na sessão de recuperação; depois encerra as outras sessões (SR-FE-13). */
export async function updatePasswordAction(
  previous: FormState<UpdatePasswordField>,
  formData: FormData,
): Promise<FormState<UpdatePasswordField>> {
  // Fluxo de recuperação: sem sessão de recuperação válida a tela mostra "link expirado" (não redireciona).
  const user = await getSessionUser();
  const attempt = nextAttempt(previous);
  if (!user || !(await hasRecoverySession())) {
    return { status: "error", attempt, code: "expired" };
  }

  const parsed = updatePasswordSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return invalid(attempt, parsed.error);

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      const translated = translateAuthError(error, "updatePassword");
      if (translated.sessionExpired) return { status: "error", attempt, code: "expired" };
      if (translated.field === "password") {
        return {
          status: "error",
          attempt,
          fieldErrors: { password: translated.message },
          focus: "password",
        };
      }
      return { status: "error", attempt, message: translated.message };
    }
    // Quem tinha a senha antiga (sessão roubada em outro aparelho) perde o acesso.
    await supabase.auth.signOut({ scope: "others" });
  } catch {
    return {
      status: "error",
      attempt,
      message: translateAuthError({ name: "AuthRetryableFetchError" }, "updatePassword").message,
    };
  }
  return { status: "success", attempt };
}
