"use server";

import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import {
  failFromDb,
  failFromZod,
  revalidateAdmin,
  UNEXPECTED_FAILURE,
  type AdminActionResult,
} from "./action-core";
import { deleteMessageSchema, resolveReportsSchema, restoreMessageSchema } from "./schemas";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type ReportStatus = "open" | "resolved" | "dismissed";

async function resolveAll(
  supabase: Supabase,
  reportIds: readonly string[],
  status: ReportStatus,
  note: string | undefined,
): Promise<{ error: { code?: string | null; message?: string | null } | null }> {
  for (const reportId of reportIds) {
    const { error } = await supabase.rpc("admin_resolve_report", {
      p_report_id: reportId,
      p_status: status,
      ...(note ? { p_note: note } : {}),
    });
    if (error) return { error };
  }
  return { error: null };
}

/** Resolver / descartar / reabrir as denúncias de um alvo (`admin_resolve_report` com nota). */
export async function resolveReportsAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = resolveReportsSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { reportIds, status, note } = parsed.data;
  try {
    const supabase = await createClient();
    const { error } = await resolveAll(supabase, reportIds, status, note);
    if (error) {
      revalidateAdmin();
      return failFromDb(error);
    }
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}

/**
 * Apagar mensagem (`admin_delete_message`, motivo ≤ 200 — fica em `moderated_messages`, nunca no `audit_log`)
 * e marcar as denúncias do grupo como resolvidas com o mesmo motivo.
 */
export async function deleteMessageAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = deleteMessageSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { messageId, reason, reportIds } = parsed.data;
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_delete_message", {
      p_message_id: messageId,
      p_reason: reason,
    });
    if (error) return failFromDb(error);
    const resolved = await resolveAll(supabase, reportIds, "resolved", reason);
    if (resolved.error) {
      revalidateAdmin();
      return failFromDb(resolved.error);
    }
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}

/** Restaurar mensagem (`admin_restore_message`) e, no "Desfazer", reabrir as denúncias do grupo. */
export async function restoreMessageAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = restoreMessageSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { messageId, reportIds, note } = parsed.data;
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_restore_message", { p_message_id: messageId });
    if (error) return failFromDb(error);
    if (reportIds.length > 0) {
      const reopened = await resolveAll(supabase, reportIds, "open", note);
      if (reopened.error) {
        revalidateAdmin();
        return failFromDb(reopened.error);
      }
    }
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}
