"use server";

import { handleAccountBanned, isAccountBanned } from "@/lib/auth/banned";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

import { deletePushSubscriptionSchema, savePushSubscriptionSchema } from "./schema";

export type PushActionResult = { ok: true } | { ok: false };

/**
 * Lembrete diário — salva a inscrição deste aparelho (RF-14, ADR-008, SR-FE-21/22).
 * `requireUser()` → Zod `.strict()` com o validador da allow-list → RPC `save_push_subscription` (upsert por endpoint,
 * máx. 5 por aluno; o banco revalida o host). Retorna só `{ ok }` (DTO mínimo, SR-FE-06); nunca ecoa o endpoint.
 * A checagem nativa Origin×Host das Server Actions cobre o CSRF (SR-FE-33).
 */
export async function savePushSubscriptionAction(input: unknown): Promise<PushActionResult> {
  await requireUser();
  const parsed = savePushSubscriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  let banned = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("save_push_subscription", {
      p_endpoint: parsed.data.endpoint,
      p_p256dh: parsed.data.keys.p256dh,
      p_auth_key: parsed.data.keys.auth,
      p_user_agent: parsed.data.userAgent?.slice(0, 200) ?? undefined,
    });
    if (error) {
      banned = isAccountBanned(error);
      if (!banned) return { ok: false };
    }
  } catch {
    return { ok: false };
  }
  if (banned) await handleAccountBanned();
  return { ok: true };
}

/**
 * Desliga o lembrete deste aparelho: apaga a própria linha por `endpoint` (RLS do dono: só `user_id = auth.uid()`).
 * Idempotente (nenhuma linha = ok). Usado pelo Switch, pelo onboarding e pelo "Sair".
 */
export async function deletePushSubscriptionAction(input: unknown): Promise<PushActionResult> {
  const user = await requireUser();
  const parsed = deletePushSubscriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .eq("endpoint", parsed.data.endpoint);
    return error ? { ok: false } : { ok: true };
  } catch {
    return { ok: false };
  }
}

/** Este aparelho tem inscrição salva? (o Switch confere o navegador e o banco). Erro = `false`. */
export async function hasPushSubscriptionAction(input: unknown): Promise<boolean> {
  const user = await requireUser();
  const parsed = deletePushSubscriptionSchema.safeParse(input);
  if (!parsed.success) return false;
  try {
    const supabase = await createClient();
    const { count, error } = await supabase
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("endpoint", parsed.data.endpoint);
    return !error && (count ?? 0) > 0;
  } catch {
    return false;
  }
}
