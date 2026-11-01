"use server";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { requireUser } from "@/lib/auth/dal";
import { joinClassSchema } from "@/lib/classes/schema";
import { GENERIC_ERROR_MESSAGE, joinClassResultMessage, translateDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

export type JoinClassStatus = "joined" | "invalid_code" | "already_member" | "rate_limited";

export type JoinClassActionResult =
  | {
      ok: true;
      status: "joined" | "already_member";
      /** Já estava nesta mesma turma (`already_member` + `same_class`). */
      sameClass: boolean;
      className: string | null;
      message: string;
    }
  | { ok: false; status: JoinClassStatus | "error"; message: string };

type RpcResult = {
  status?: unknown;
  same_class?: unknown;
  class?: { name?: unknown } | null;
  retry_after_seconds?: unknown;
};

function asResult(data: unknown): RpcResult | null {
  return data !== null && typeof data === "object" && !Array.isArray(data)
    ? (data as RpcResult)
    : null;
}

/**
 * Entrar numa turma pelo código (onboarding passo 4; ranking-turmas.md › Entrar numa turma).
 * `requireUser()` → Zod `.strict()` → `join_class_by_code` → mensagens de `joinClassResultMessage` (erros.md §3.2).
 * Conta banida (`ACCOUNT_BANNED`) → `handleAccountBanned()` (sai e vai para /conta-bloqueada). Devolve DTO mínimo.
 */
export async function joinClassAction(input: unknown): Promise<JoinClassActionResult> {
  await requireUser();

  const parsed = joinClassSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      status: "invalid_code",
      message: parsed.error.issues[0]?.message ?? GENERIC_ERROR_MESSAGE,
    };
  }

  let data: unknown;
  let banned = false;
  try {
    const supabase = await createClient();
    const response = await supabase.rpc("join_class_by_code", { p_code: parsed.data.code });
    if (response.error) {
      banned = isAccountBanned(response.error);
      if (!banned) return { ok: false, status: "error", message: translateDbError(response.error) };
    }
    data = response.data;
  } catch {
    return { ok: false, status: "error", message: GENERIC_ERROR_MESSAGE };
  }
  // Fora do try: `handleAccountBanned()` termina com `redirect()`, que lança para o Next.
  if (banned) await handleAccountBanned();

  const result = asResult(data);
  const message = joinClassResultMessage(result);
  const name =
    typeof result?.class?.name === "string" && result.class.name.trim() !== ""
      ? result.class.name
      : null;

  switch (result?.status) {
    case "joined":
      return { ok: true, status: "joined", sameClass: false, className: name, message };
    case "already_member":
      return {
        ok: true,
        status: "already_member",
        sameClass: result.same_class === true,
        className: name,
        message,
      };
    case "invalid_code":
    case "rate_limited":
      return { ok: false, status: result.status, message };
    default:
      return { ok: false, status: "error", message: GENERIC_ERROR_MESSAGE };
  }
}
