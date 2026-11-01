"use server";

import { translateAuthError } from "@/lib/auth/auth-errors";
import { getMyProfile, requireUser } from "@/lib/auth/dal";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import {
  disableTotpSchema,
  enrollTotpVerifySchema,
  type EnrollTotpField,
} from "@/lib/validation/auth";
import {
  formDataToObject,
  nextAttempt,
  zodFieldErrors,
  type FieldErrors,
  type FormState,
} from "@/lib/validation/form";

/**
 * MFA TOTP do admin (D-A3, SR-FE-08, modelo.md §15.4). Cada ação: `requireUser()` primeiro, só `role = admin`,
 * entrada Zod `.strict()` e `factorId` sempre conferido contra `listFactors()` do PRÓPRIO usuário.
 */
const SETTINGS_PATH = "/perfil/configuracoes";
const ENROLL_FAILED = "Não deu para gerar o código. Tente de novo.";
const NOT_ALLOWED = "Você não tem permissão para fazer isso.";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;
type Factor = { id: string; factor_type: string; status: string };

async function isAdmin(): Promise<boolean> {
  const profile = await getMyProfile();
  return profile?.role === "admin";
}

async function ownTotpFactors(supabase: SupabaseServer): Promise<Factor[] | null> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error || !data) return null;
  return (data.all as Factor[]).filter((factor) => factor.factor_type === "totp");
}

export type StartTotpResult =
  | { ok: true; factorId: string; qrCode: string; secret: string }
  | { ok: false; message: string; alreadyActive?: boolean };

/**
 * Começa o cadastro do app autenticador: remove antes os fatores TOTP NÃO verificados do próprio usuário (cadastros
 * abandonados não acumulam) e chama `mfa.enroll`. Devolve o QR (data URI do Auth) e a chave para digitar.
 */
export async function startTotpEnrollmentAction(): Promise<StartTotpResult> {
  await requireUser();
  if (!(await isAdmin())) return { ok: false, message: NOT_ALLOWED };

  try {
    const supabase = await createClient();
    const factors = await ownTotpFactors(supabase);
    if (!factors) return { ok: false, message: ENROLL_FAILED };
    if (factors.some((factor) => factor.status === "verified")) {
      return {
        ok: false,
        message: "A verificação em duas etapas já está ativada.",
        alreadyActive: true,
      };
    }
    for (const factor of factors) {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `BitEnglish ${Date.now().toString(36)}`,
    });
    if (error || !data || data.type !== "totp") return { ok: false, message: ENROLL_FAILED };
    return { ok: true, factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
  } catch {
    return { ok: false, message: ENROLL_FAILED };
  }
}

export type VerifyTotpState = FormState<EnrollTotpField> & { redirectTo?: string };

/**
 * Confirma o cadastro com o 1º código (`challengeAndVerify` → sessão aal2). Sucesso devolve o destino já validado
 * (`?voltar=` por `safeRedirectPath`, padrão Configurações); o cliente mostra o Toast e navega.
 */
export async function verifyTotpEnrollmentAction(
  previous: VerifyTotpState,
  formData: FormData,
): Promise<VerifyTotpState> {
  await requireUser();
  const attempt = nextAttempt(previous);
  if (!(await isAdmin())) return { status: "error", attempt, message: NOT_ALLOWED };

  const parsed = enrollTotpVerifySchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      status: "error",
      attempt,
      fieldErrors: zodFieldErrors(parsed.error) as FieldErrors<EnrollTotpField>,
      focus: "code",
    };
  }

  const { factorId, code, voltar } = parsed.data;
  try {
    const supabase = await createClient();
    const factors = await ownTotpFactors(supabase);
    if (!factors?.some((factor) => factor.id === factorId)) {
      return { status: "error", attempt, message: ENROLL_FAILED };
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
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
        : { status: "error", attempt, message: translated.message };
    }
  } catch {
    return { status: "error", attempt, message: GENERIC_ERROR_MESSAGE };
  }

  return { status: "success", attempt, redirectTo: safeRedirectPath(voltar, SETTINGS_PATH) };
}

export type DisableTotpResult = { ok: true } | { ok: false; message: string; field?: "code" };

/**
 * Desativa o TOTP (exige aal2): confere o código atual com `challengeAndVerify` (leva a sessão a aal2 e prova que
 * a pessoa ainda tem o app) e então `mfa.unenroll`. `input` = `{ factorId, code }`.
 */
export async function disableTotpAction(input: unknown): Promise<DisableTotpResult> {
  await requireUser();
  if (!(await isAdmin())) return { ok: false, message: NOT_ALLOWED };

  const parsed = disableTotpSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return issue?.path[0] === "code"
      ? { ok: false, message: issue.message, field: "code" }
      : { ok: false, message: GENERIC_ERROR_MESSAGE };
  }

  const { factorId, code } = parsed.data;
  try {
    const supabase = await createClient();
    const factors = await ownTotpFactors(supabase);
    const factor = factors?.find((item) => item.id === factorId && item.status === "verified");
    if (!factor) return { ok: false, message: GENERIC_ERROR_MESSAGE };

    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (verifyError) {
      const translated = translateAuthError(verifyError, "mfa");
      return translated.field === "code"
        ? { ok: false, message: translated.message, field: "code" }
        : { ok: false, message: translated.message };
    }
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) return { ok: false, message: translateAuthError(error, "mfa").message };
  } catch {
    return { ok: false, message: GENERIC_ERROR_MESSAGE };
  }
  return { ok: true };
}
