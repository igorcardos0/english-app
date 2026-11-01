import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/**
 * Conta banida (D-A5, modelo.md §15.2): toda RPC do aluno responde `P0001 ACCOUNT_BANNED` (o JWT ainda válido
 * não ajuda). Uso em qualquer Server Action/Route Handler que chama RPC:
 *
 *   const { data, error } = await supabase.rpc("...");
 *   if (isAccountBanned(error)) await handleAccountBanned(); // encerra a sessão e vai para /conta-bloqueada
 *
 * `handleAccountBanned()` termina com `redirect()` (lança para o Next): chame-o FORA de `try/catch`, ou
 * guarde um `banned = true` dentro do `try` e chame depois (ver `src/lib/classes/actions.ts`).
 *
 * Em Server Component (leitura), chame `handleAccountBanned()` também: o `signOut` funciona fora de ação quando
 * o proxy grava cookies; se não puder gravar, a página de bloqueio oferece "Sair".
 */
export const ACCOUNT_BANNED_PATH = "/conta-bloqueada";

export function isAccountBanned(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return code === "P0001" && typeof message === "string" && message.trim() === "ACCOUNT_BANNED";
}

async function clearAuthCookies(): Promise<void> {
  try {
    const store = await cookies();
    for (const cookie of store.getAll()) {
      if (cookie.name.startsWith("sb-")) store.delete(cookie.name);
    }
  } catch {
    // Server Component: cookies só-leitura; a página de bloqueio oferece "Sair".
  }
}

/** Encerra a sessão neste aparelho e leva à página de conta bloqueada. Nunca retorna. */
export async function handleAccountBanned(): Promise<never> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) await clearAuthCookies();
  } catch {
    await clearAuthCookies();
  }
  redirect(ACCOUNT_BANNED_PATH);
}
