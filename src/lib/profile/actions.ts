"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/dal";
import { dbErrorCode, translateDbError } from "@/lib/errors";
import { profilePatchSchema } from "@/lib/profile/schema";
import type { Database } from "@/lib/supabase/types";
import { createClient } from "@/lib/supabase/server";

export type ActionResult =
  | { ok: true }
  | { ok: false; message: string; field?: "displayName" | "avatarKey" | "dailyGoalMinutes" };

type ProfileField = "displayName" | "avatarKey" | "dailyGoalMinutes";
type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

const SAVE_FAILED = "Não deu para salvar. Tente de novo.";
const FIELDS: readonly ProfileField[] = ["displayName", "avatarKey", "dailyGoalMinutes"];

const DB_CODE_FIELD: Readonly<Record<string, ProfileField>> = {
  DISPLAY_NAME_INVALID: "displayName",
  DISPLAY_NAME_RESERVED: "displayName",
  DISPLAY_NAME_PROFANITY: "displayName",
};

function isProfileField(value: unknown): value is ProfileField {
  return typeof value === "string" && (FIELDS as readonly string[]).includes(value);
}

/**
 * Atualiza o próprio perfil (nome, avatar, meta diária; `completeOnboarding` marca `onboarded_at`).
 * Devolve só `{ ok }` ou mensagem traduzida (nunca a linha do banco nem o erro cru — SR-FE-06/27).
 */
export async function updateProfileAction(patch: unknown): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = profilePatchSchema.safeParse(patch);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    return {
      ok: false,
      message: issue?.message ?? SAVE_FAILED,
      ...(isProfileField(field) ? { field } : {}),
    };
  }

  const { displayName, avatarKey, dailyGoalMinutes, completeOnboarding } = parsed.data;
  const update: ProfileUpdate = {};
  if (displayName !== undefined) update.display_name = displayName;
  if (avatarKey !== undefined) update.avatar_key = avatarKey;
  if (dailyGoalMinutes !== undefined) update.daily_goal_minutes = dailyGoalMinutes;
  if (completeOnboarding === true) update.onboarded_at = new Date().toISOString();

  try {
    const supabase = await createClient();
    const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
    if (error) {
      const code = dbErrorCode(error);
      const field = code ? DB_CODE_FIELD[code] : undefined;
      return { ok: false, message: translateDbError(error), ...(field ? { field } : {}) };
    }
  } catch {
    return { ok: false, message: SAVE_FAILED };
  }

  revalidatePath("/(app)/(main)", "layout");
  return { ok: true };
}
