"use server";

import { getAiServerStatus } from "@/lib/ai/availability";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import {
  failFromDb,
  failFromZod,
  revalidateAdmin,
  UNEXPECTED_FAILURE,
  type AdminActionResult,
} from "./action-core";
import { settingsPatchSchema } from "./schemas";

/** Campo do formulário para cada chave de `settings` recusada pelo banco (`SETTINGS_INVALID` com `details.key`). */
const FIELD_BY_KEY: Readonly<Record<string, string>> = Object.freeze({
  season_start: "seasonStart",
  season_end: "seasonEnd",
  default_daily_goal_minutes: "defaultDailyGoal",
  chat_max_per_minute: "perMinute",
  chat_max_per_day: "perDay",
  ai_tutor_enabled: "enabled",
});

function invalidKey(details: string | null | undefined): string | null {
  if (!details) return null;
  try {
    const parsed = JSON.parse(details) as { key?: unknown };
    return typeof parsed.key === "string" ? parsed.key : null;
  } catch {
    return null;
  }
}

/**
 * Salva um Card de Admin › Configurações (`admin_update_settings`, patch parcial; uma seção por vez para que uma
 * mudança não carregue outras). O tutor só liga com `AI_TUTOR_ENABLED` e a chave no servidor (contrato §2.3).
 * Motivo opcional → `p_reason` (só quando o admin escreve).
 */
export async function updateSettingsAction(input: unknown): Promise<AdminActionResult> {
  await requireAdmin();
  const parsed = settingsPatchSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const data = parsed.data;

  let patch: Record<string, string | number | boolean>;
  switch (data.section) {
    case "season":
      patch = { season_start: data.seasonStart, season_end: data.seasonEnd };
      break;
    case "goal":
      patch = { default_daily_goal_minutes: data.defaultDailyGoal };
      break;
    case "chat":
      patch = { chat_max_per_minute: data.perMinute, chat_max_per_day: data.perDay };
      break;
    case "tutor": {
      const status = getAiServerStatus();
      if (data.enabled && !(status.envEnabled && status.keyConfigured)) {
        return {
          ok: false,
          message: 'A chave de IA não está configurada no servidor. O tutor continua "Em breve".',
          field: "enabled",
        };
      }
      patch = { ai_tutor_enabled: data.enabled };
      break;
    }
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("admin_update_settings", {
      p_patch: patch,
      ...(data.reason ? { p_reason: data.reason } : {}),
    });
    if (error) {
      const failure = failFromDb(error);
      const key = failure.code === "SETTINGS_INVALID" ? invalidKey(error.details) : null;
      const field = key ? FIELD_BY_KEY[key] : undefined;
      return field ? { ...failure, field } : failure;
    }
  } catch {
    return UNEXPECTED_FAILURE;
  }
  revalidateAdmin();
  return { ok: true, data: null };
}
