import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

/**
 * Data Access Layer de autenticação (SR-FE-05..08). Toda decisão de autorização do servidor passa por aqui.
 * - Identidade sempre por `auth.getClaims()` (JWT verificado); a leitura de sessão sem verificação nunca é usada no servidor.
 * - Funções memorizadas por requisição com `cache()` do React: chamar em layout e página não repete a consulta.
 * - O `proxy.ts` é só a 1ª camada (redirect de UX); estas funções são a checagem real.
 */
export type SessionUser = { id: string; email: string | null; aal: "aal1" | "aal2" };

export type MyProfile = {
  id: string;
  displayName: string;
  avatarKey: string;
  dailyGoalMinutes: 5 | 10 | 15;
  role: "student" | "admin";
  onboardedAt: string | null;
};

const PROFILE_COLUMNS = "id, display_name, avatar_key, daily_goal_minutes, role, onboarded_at";

function toDailyGoal(value: number): 5 | 10 | 15 {
  return value === 5 || value === 15 ? value : 10;
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;

  const { sub, email, aal } = data.claims;
  if (typeof sub !== "string" || sub === "") return null;
  return {
    id: sub,
    email: typeof email === "string" && email !== "" ? email : null,
    aal: aal === "aal2" ? "aal2" : "aal1",
  };
});

/** Sem sessão válida → `/entrar`. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/entrar");
  return user;
}

/** Perfil do próprio usuário (RLS: só a própria linha). `null` sem sessão, sem linha ou com erro de leitura. */
export const getMyProfile = cache(async (): Promise<MyProfile | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data) return null;

  return {
    id: data.id,
    displayName: data.display_name,
    avatarKey: data.avatar_key,
    dailyGoalMinutes: toDailyGoal(data.daily_goal_minutes),
    role: data.role === "admin" ? "admin" : "student",
    onboardedAt: data.onboarded_at,
  };
});

/**
 * Área admin (SR-FE-07/08). Chamar no `admin/layout.tsx` E em cada página/ação admin.
 * - sem sessão ou papel ≠ admin → 404 (não revela que a área existe);
 * - admin em aal1 → desafio TOTP (se já tem fator verificado) ou cadastro do fator;
 * - por fim `is_admin()` no banco (que também exige aal2) → senão 404.
 */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) notFound();

  const profile = await getMyProfile();
  if (!profile || profile.role !== "admin") notFound();

  const supabase = await createClient();

  if (user.aal !== "aal2") {
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
    const hasVerifiedTotp =
      !factorsError && (factors?.totp ?? []).some((factor) => factor.status === "verified");
    if (hasVerifiedTotp) redirect("/entrar/verificacao?voltar=/admin");
    redirect("/perfil/configuracoes/seguranca?voltar=/admin");
  }

  const { data: isAdmin, error } = await supabase.rpc("is_admin");
  if (error || isAdmin !== true) notFound();

  return user;
}
