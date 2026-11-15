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
import { createClassSchema, regenerateInviteCodeSchema, updateClassSchema } from "./schemas";

export type AdminClassDto = { id: string; name: string; inviteCode: string };

function toClassDto(value: unknown): AdminClassDto | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { id?: unknown; name?: unknown; invite_code?: unknown };
  if (typeof row.id !== "string" || typeof row.name !== "string") return null;
  return {
    id: row.id,
    name: row.name,
    inviteCode: typeof row.invite_code === "string" ? row.invite_code : "",
  };
}

/** Nova turma (`admin_create_class`; código gerado no banco; CLASS_NAME_TAKEN). */
export async function createClassAction(input: unknown): Promise<AdminActionResult<AdminClassDto>> {
  await requireAdmin();
  const parsed = createClassSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { name, symbol, color } = parsed.data;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_create_class", {
      p_name: name,
      p_emblem_symbol: symbol,
      p_emblem_color: color,
    });
    if (error)
      return {
        ...failFromDb(error),
        ...(error.message === "CLASS_NAME_TAKEN" ? { field: "name" } : {}),
      };
    const dto = toClassDto(data);
    if (!dto) return UNEXPECTED_FAILURE;
    revalidateAdmin();
    return { ok: true, data: dto };
  } catch {
    return UNEXPECTED_FAILURE;
  }
}

/** Editar nome/emblema (`admin_update_class`). */
export async function updateClassAction(input: unknown): Promise<AdminActionResult<AdminClassDto>> {
  await requireAdmin();
  const parsed = updateClassSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { classId, name, symbol, color } = parsed.data;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_update_class", {
      p_class_id: classId,
      p_name: name,
      p_emblem_symbol: symbol,
      p_emblem_color: color,
    });
    if (error)
      return {
        ...failFromDb(error),
        ...(error.message === "CLASS_NAME_TAKEN" ? { field: "name" } : {}),
      };
    const dto = toClassDto(data);
    if (!dto) return UNEXPECTED_FAILURE;
    revalidateAdmin();
    return { ok: true, data: dto };
  } catch {
    return UNEXPECTED_FAILURE;
  }
}

/** Gerar novo código (`admin_regenerate_invite_code`; o antigo para de valer). Motivo opcional → `p_reason`. */
export async function regenerateInviteCodeAction(
  input: unknown,
): Promise<AdminActionResult<{ inviteCode: string }>> {
  await requireAdmin();
  const parsed = regenerateInviteCodeSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { classId, reason } = parsed.data;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("admin_regenerate_invite_code", {
      p_class_id: classId,
      ...(reason ? { p_reason: reason } : {}),
    });
    if (error) return failFromDb(error);
    if (typeof data !== "string") return UNEXPECTED_FAILURE;
    revalidateAdmin();
    return { ok: true, data: { inviteCode: data } };
  } catch {
    return UNEXPECTED_FAILURE;
  }
}
