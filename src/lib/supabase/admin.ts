import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getServerEnv } from "@/lib/env";

import type { Database } from "./types";

/**
 * Cliente com a secret key (ignora RLS) — SR-FE-02. Usos permitidos: Auth Admin API (ban/desban, SR-FE-17) e a rota
 * `/api/cron/streak-reminder` (SR-FE-19/20). Nunca para ler ou gravar dados em nome do usuário logado (use `@/lib/supabase/server`).
 * Crie um por requisição; sem sessão persistida.
 */
export function createAdminClient(): SupabaseClient<Database> {
  const env = getServerEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
