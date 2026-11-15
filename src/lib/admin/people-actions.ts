"use server";

import { requireAdmin } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import {
  failFromDb,
  failFromZod,
  revalidateAdmin,
  UNEXPECTED_FAILURE,
  type AdminActionResult,
} from "./action-core";
import {
  banUserSchema,
  deleteUserSchema,
  moveUsersSchema,
  setRoleSchema,
  suspendUserSchema,
  userIdSchema,
} from "./schemas";

/** ~100 anos: o GoTrue não tem "permanente"; `"none"` desfaz (auth-js 2.118, `AdminUserAttributes.ban_duration`). */
const AUTH_BAN_DURATION = "876000h";

/**
 * 2ª camada do ban (SR-FE-17): Auth Admin API com a secret key — impede novo login e refresh.
 * Só é chamada DEPOIS de `requireAdmin()` e do sucesso da RPC (que reconfere `is_admin()` no banco).
 * Falha → `false` + log sem dado pessoal (SR-FE-27); a 1ª camada (banco) já vale.
 */
async function setAuthLoginBlocked(userId: string, blocked: boolean): Promise<boolean> {
  const op = blocked ? "ban" : "unban";
  try {
    const { error } = await createAdminClient().auth.admin.updateUserById(userId, {
      ban_duration: blocked ? AUTH_BAN_DURATION : "none",
    });
    if (error) {
      console.error("[admin] auth login-block layer failed", { op, status: error.status ?? null });
      return false;
    }
    return true;
  } catch {
    console.error("[admin] auth login-block layer failed", { op, status: "exception" });
    return false;
  }
}

async function callRpc(
  run: (supabase: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{
    error: { code?: string | null; message?: string | null } | null;
  }>,
): Promise<AdminActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await run(supabase);
    if (error) return failFromDb(error);
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}

/** Mudar papel (`admin_set_role`; TARGET_IS_SELF, LAST_ADMIN). Motivo opcional → `p_reason`. */
export async function setRoleAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = setRoleSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { userId, role, reason } = parsed.data;
  return callRpc((supabase) =>
    supabase.rpc("admin_set_role", {
      p_user_id: userId,
      p_role: role,
      ...(reason ? { p_reason: reason } : {}),
    }),
  );
}

/** Mover (classId) ou remover da turma (classId null), individual ou em lote (até 200). Motivo opcional. */
export async function moveUsersAction(
  input: unknown,
): Promise<AdminActionResult<{ moved: number }>> {
  await requireAdmin();
  const parsed = moveUsersSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { userIds, classId, reason } = parsed.data;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_move_users", {
      p_user_ids: userIds,
      // Os tipos gerados marcam o uuid como string; a RPC aceita null (= remover da turma).
      p_class_id: classId as string,
      ...(reason ? { p_reason: reason } : {}),
    });
    if (error) return failFromDb(error);
    revalidateAdmin();
    return { ok: true, data: { moved: typeof data === "number" ? data : 0 } };
  } catch {
    return UNEXPECTED_FAILURE;
  }
}

/** Suspender o chat (`admin_suspend_user`, ≤ 365 dias; motivo visível para a pessoa). */
export async function suspendUserAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = suspendUserSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { userId, until, reason } = parsed.data;
  return callRpc((supabase) =>
    supabase.rpc("admin_suspend_user", { p_user_id: userId, p_until: until, p_reason: reason }),
  );
}

/** Tirar a suspensão (também é o "Desfazer" do Toast). */
export async function liftSuspensionAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = userIdSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { userId } = parsed.data;
  return callRpc((supabase) => supabase.rpc("admin_lift_suspension", { p_user_id: userId }));
}

/**
 * Banir em duas camadas (SR-FE-17): 1) `admin_ban_user` (efeito imediato no banco); 2) Auth Admin API
 * `ban_duration`. Se a 2ª falhar, a ação vale (ban no banco) e `loginBlocked: false` vira aviso no Toast.
 */
export async function banUserAction(
  input: unknown,
): Promise<AdminActionResult<{ loginBlocked: boolean }>> {
  await requireAdmin();
  const parsed = banUserSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { userId, reason } = parsed.data;
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_ban_user", { p_user_id: userId, p_reason: reason });
    if (error) return failFromDb(error);
  } catch {
    return UNEXPECTED_FAILURE;
  }
  const loginBlocked = await setAuthLoginBlocked(userId, true);
  revalidateAdmin();
  return { ok: true, data: { loginBlocked } };
}

/** Reativar: `admin_unban_user` e depois `ban_duration: "none"` no Auth. */
export async function unbanUserAction(
  input: unknown,
): Promise<AdminActionResult<{ loginUnblocked: boolean }>> {
  await requireAdmin();
  const parsed = userIdSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { userId } = parsed.data;
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_unban_user", { p_user_id: userId });
    if (error) return failFromDb(error);
  } catch {
    return UNEXPECTED_FAILURE;
  }
  const loginUnblocked = await setAuthLoginBlocked(userId, false);
  revalidateAdmin();
  return { ok: true, data: { loginUnblocked } };
}

/**
 * Excluir conta (`admin_delete_user`; LAST_ADMIN). A confirmação digitada (nome de exibição) é conferida aqui
 * contra o banco, não só no cliente. Motivo opcional → `p_reason` (`details.reason` de `user.delete`).
 */
export async function deleteUserAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = deleteUserSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { userId, confirmName, reason } = parsed.data;
  try {
    const supabase = await createClient();
    const { data: profile, error: readError } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle();
    if (readError) return failFromDb(readError);
    if (!profile) return { ok: false, message: "Não encontramos esta pessoa.", code: "NOT_FOUND" };
    if (profile.display_name !== confirmName) {
      return {
        ok: false,
        message: "O nome digitado não confere.",
        field: "confirmName",
      };
    }
    const { error } = await supabase.rpc("admin_delete_user", {
      p_user_id: userId,
      ...(reason ? { p_reason: reason } : {}),
    });
    if (error) return failFromDb(error);
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}
