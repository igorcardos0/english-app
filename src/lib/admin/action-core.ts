import "server-only";

import { revalidatePath } from "next/cache";

import { dbErrorCode, GENERIC_ERROR_MESSAGE, translateDbError } from "@/lib/errors";
import type { z } from "@/lib/zod";

import type { AdminActionFailure } from "./action-result";

export type { AdminActionFailure, AdminActionResult } from "./action-result";

/** Microcopy do admin para códigos do banco (README › Toasts/Permissões; turmas.md › Erros do Dialog). */
const ADMIN_DB_MESSAGES: Readonly<Record<string, string>> = Object.freeze({
  TARGET_IS_SELF: "Você não pode fazer isso com a sua própria conta.",
  TARGET_IS_ADMIN: "Não é possível banir ou suspender um administrador.",
  LAST_ADMIN: "É preciso manter pelo menos um admin.",
  CLASS_NAME_TAKEN: "Já existe uma turma com esse nome.",
  NOT_FOUND: "Não encontramos este item. Ele pode ter sido removido.",
  SETTINGS_INVALID: "Configuração inválida. Confira os valores.",
});

export const MFA_REQUIRED_MESSAGE =
  "Sua verificação em duas etapas expirou. Confirme o código para continuar.";

type DbError = { code?: string | null; message?: string | null; details?: string | null };

/**
 * Erro do banco → falha do DTO. `FORBIDDEN` numa action admin = a sessão perdeu aal2 (ou foi encerrada):
 * o cliente leva ao desafio MFA (`mfaRequired`). Nunca devolve `error.message` cru (SR-FE-27).
 */
export function failFromDb(error: DbError): AdminActionFailure {
  const code = dbErrorCode(error);
  if (code === "FORBIDDEN" || code === "AUTH_REQUIRED") {
    return { ok: false, message: MFA_REQUIRED_MESSAGE, mfaRequired: true };
  }
  if (code && Object.hasOwn(ADMIN_DB_MESSAGES, code)) {
    return { ok: false, message: ADMIN_DB_MESSAGES[code] ?? GENERIC_ERROR_MESSAGE, code };
  }
  return { ok: false, message: translateDbError(error), ...(code ? { code } : {}) };
}

/** Falha de validação (1ª mensagem + campo, para o formulário marcar o erro). */
export function failFromZod(error: z.ZodError): AdminActionFailure {
  const issue = error.issues[0];
  const field = issue?.path.map(String).join(".") || undefined;
  return {
    ok: false,
    message:
      issue?.message && !issue.message.startsWith("Invalid")
        ? issue.message
        : GENERIC_ERROR_MESSAGE,
    ...(field ? { field } : {}),
  };
}

export const UNEXPECTED_FAILURE: AdminActionFailure = Object.freeze({
  ok: false,
  message: GENERIC_ERROR_MESSAGE,
}) as AdminActionFailure;

/** Revalida a área admin inteira (páginas dinâmicas; nenhum cache compartilhado de dado admin — SR-FE-61). */
export function revalidateAdmin(): void {
  revalidatePath("/admin", "layout");
}
