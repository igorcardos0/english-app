"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const SIGNED_OUT_PATH = "/entrar?aviso=saiu";

/** Remove os cookies de sessão do Supabase (`sb-*`) quando o servidor de Auth não respondeu. */
async function clearAuthCookies(): Promise<void> {
  try {
    const store = await cookies();
    for (const cookie of store.getAll()) {
      if (cookie.name.startsWith("sb-")) store.delete(cookie.name);
    }
  } catch {
    // Sem acesso aos cookies: nada mais a fazer; o redirect ainda acontece.
  }
}

async function endSession(scope: "local" | "global"): Promise<void> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope });
    if (error) await clearAuthCookies();
  } catch {
    // "Sair nunca falha para o usuário": erro de rede ainda encerra a sessão neste aparelho.
    await clearAuthCookies();
  }
  redirect(SIGNED_OUT_PATH);
}

/** Sai só deste aparelho. */
export async function signOutAction(): Promise<void> {
  await requireUser();
  await endSession("local");
}

/** Sai de todos os aparelhos (revoga todas as sessões). */
export async function signOutEverywhereAction(): Promise<void> {
  await requireUser();
  await endSession("global");
}
