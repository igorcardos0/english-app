import "server-only";

import { createClient } from "@/lib/supabase/server";

/** Validade da sessão aberta pelo link de recuperação para trocar a senha (igual ao `otp_expiry` do Auth). */
const RECOVERY_WINDOW_SECONDS = 60 * 60;

/**
 * Métodos de `amr` de uma sessão aberta por link de e-mail (conferido no GoTrue local): `recovery` no fluxo PKCE do
 * `@supabase/ssr` (`?code=` → `exchangeCodeForSession`) e `otp` no fluxo `?token_hash=&type=recovery` (`verifyOtp`).
 * O app não tem login por link mágico/OTP, então `otp` só nasce de link de e-mail (prova de posse do e-mail).
 */
const EMAIL_LINK_METHODS = new Set(["recovery", "otp"]);

type AmrEntry = { method?: unknown; timestamp?: unknown };

/**
 * A sessão atual veio de um link de recuperação recente (claims verificadas por `getClaims()`)? Só ela pode trocar a
 * senha sem informar a atual: uma sessão comum de login (`amr` = `password`) não passa — trocar a senha logado
 * exige reautenticação (SR-FE-13, fora desta onda).
 */
export async function hasRecoverySession(
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims) return false;
    const amr: unknown = (data.claims as { amr?: unknown }).amr;
    if (!Array.isArray(amr)) return false;
    return amr.some((entry: AmrEntry | null) => {
      if (!entry || typeof entry !== "object" || typeof entry.method !== "string") return false;
      if (!EMAIL_LINK_METHODS.has(entry.method)) return false;
      return (
        typeof entry.timestamp === "number" &&
        nowSeconds - entry.timestamp <= RECOVERY_WINDOW_SECONDS
      );
    });
  } catch {
    return false;
  }
}
