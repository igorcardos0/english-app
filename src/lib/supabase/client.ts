import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./types";

/**
 * Cliente Supabase do navegador (chat: Realtime, envio, paginação). Um por aba (singleton).
 * - SR-FE-01: só a chave publishable (embutida no bundle pelo Next; a secret nunca chega aqui).
 * - SR-FE-04: a sessão fica nos cookies `sb-*` (mesmos do servidor e do `proxy.ts`), nunca em localStorage —
 *   o `@supabase/ssr` ignora `auth.storage` e grava em `document.cookie`.
 * Não importa `@/lib/env` (que traz o Zod): as variáveis públicas são lidas por referência estática.
 */
let browserClient: SupabaseClient<Database> | null = null;

export function createClient(): SupabaseClient<Database> {
  if (browserClient) return browserClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || key.startsWith("sb_secret_")) {
    throw new Error("Supabase do navegador sem configuração pública válida.");
  }
  browserClient = createBrowserClient<Database>(url, key, {
    // Mesmo critério do servidor: em https o cookie de sessão renovado no navegador sai com Secure.
    cookieOptions: {
      secure: typeof window !== "undefined" && window.location.protocol === "https:",
      sameSite: "lax",
      path: "/",
    },
    isSingleton: true,
  });
  return browserClient;
}
