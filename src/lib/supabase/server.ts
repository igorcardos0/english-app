import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { getPublicEnv } from "@/lib/env";

import type { Database } from "./types";

/**
 * Cliente Supabase do servidor (RSC, Server Actions, Route Handlers), com a sessão dos cookies da requisição.
 * Crie um por requisição; nunca compartilhe entre requisições. Usa só a chave publishable (RLS vale sempre).
 */
export async function createClient(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies();
  const env = getPublicEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      // SR-FE-04: mesmo critério do src/proxy.ts — em https (Preview/Production) o cookie de sessão gravado por
      // Server Actions/Route Handlers (login, cadastro, MFA) já sai com Secure; em http://localhost não.
      cookieOptions: { secure: new URL(env.NEXT_PUBLIC_SITE_URL).protocol === "https:" },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Chamado de um Server Component (cookies só-leitura): o proxy renova a sessão na próxima requisição.
          }
        },
      },
    },
  );
}
