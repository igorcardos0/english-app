"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { isRateLimitError, translateAuthError } from "@/lib/auth/auth-errors";
import { requireUser } from "@/lib/auth/dal";
import { dbErrorCode, translateDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { deleteAccountSchema, type DeleteAccountField } from "@/lib/validation/auth";
import {
  formDataToObject,
  nextAttempt,
  zodFieldErrors,
  type FieldErrors,
  type FormState,
} from "@/lib/validation/form";

/** perfil-configuracoes.md › Excluir conta › Erros. */
const DELETE_FAILED = "Não deu para excluir agora. Nada foi apagado. Tente de novo.";
const WRONG_PASSWORD = "Senha incorreta.";
const RATE_LIMITED = "Muitas tentativas. Espere alguns minutos.";
const ACCOUNT_DELETED_PATH = "/entrar?aviso=conta-excluida";

/** Códigos de `delete_my_account` com mensagem própria (erros.md §2.2). */
const KNOWN_DELETE_ERRORS = new Set(["REAUTH_REQUIRED", "LAST_ADMIN"]);

async function clearAuthCookies(): Promise<void> {
  try {
    const store = await cookies();
    for (const cookie of store.getAll()) {
      if (cookie.name.startsWith("sb-")) store.delete(cookie.name);
    }
  } catch {
    // Sem acesso aos cookies: o redirect ainda acontece; o JWT órfão não acessa mais nada (perfil apagado).
  }
}

/**
 * Exclusão da própria conta (RF-23, SR-FE-18, lgpd.md §5 — alternativa "dentro do banco"):
 * `requireUser()` → Zod (senha + "EXCLUIR") → reautenticação NO SERVIDOR com `signInWithPassword` (e-mail das
 * claims) → `rpc("delete_my_account")` com o token novo (o banco exige `amr` de senha ≤ 5 min) → sai deste
 * aparelho e apaga os cookies `sb-*` → `/entrar?aviso=conta-excluida`. Qualquer falha antes da RPC: nada apagado.
 * Limite de tentativas: o nativo do Auth (`sign_in_sign_ups`, por IP). O limite de 5/h por usuário do SR-FE-18
 * precisa de armazenamento no banco (pendência registrada no relatório O1-FE-01.3).
 */
export async function deleteAccountAction(
  previous: FormState<DeleteAccountField>,
  formData: FormData,
): Promise<FormState<DeleteAccountField>> {
  const user = await requireUser();
  const attempt = nextAttempt(previous);

  const parsed = deleteAccountSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    return {
      status: "error",
      attempt,
      fieldErrors: zodFieldErrors(parsed.error) as FieldErrors<DeleteAccountField>,
    };
  }
  if (!user.email) return { status: "error", attempt, message: DELETE_FAILED };

  try {
    const supabase = await createClient();

    const { data: reauth, error: reauthError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.password,
    });
    if (reauthError) {
      if (isRateLimitError(reauthError)) return { status: "error", attempt, message: RATE_LIMITED };
      const translated = translateAuthError(reauthError, "reauthenticate");
      return translated.field === "password"
        ? {
            status: "error",
            attempt,
            fieldErrors: { password: WRONG_PASSWORD },
            focus: "password",
            reset: ["password"],
          }
        : { status: "error", attempt, message: DELETE_FAILED };
    }
    // Defesa extra: a reautenticação tem de ser da MESMA pessoa da sessão.
    if (reauth.user?.id !== user.id) return { status: "error", attempt, message: DELETE_FAILED };

    const { error: deleteError } = await supabase.rpc("delete_my_account");
    if (deleteError) {
      const code = dbErrorCode(deleteError);
      return {
        status: "error",
        attempt,
        message:
          code && KNOWN_DELETE_ERRORS.has(code) ? translateDbError(deleteError) : DELETE_FAILED,
      };
    }

    // A sessão já não existe no Auth (apagada em cascata): o signOut pode falhar; os cookies saem de qualquer jeito.
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // segue para a limpeza manual
    }
  } catch {
    return { status: "error", attempt, message: DELETE_FAILED };
  }

  await clearAuthCookies();
  redirect(ACCOUNT_DELETED_PATH);
}
