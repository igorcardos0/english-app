import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";
import { z } from "@/lib/zod";

/** Tipos de link de e-mail aceitos (allow-list do `verifyOtp`). */
const OTP_TYPES = ["signup", "recovery", "invite", "magiclink", "email", "email_change"] as const;

const callbackSchema = z.object({
  code: z.string().min(1).max(512).optional(),
  token_hash: z.string().min(1).max(512).optional(),
  type: z.enum(OTP_TYPES).optional(),
  next: z.string().max(2048).optional(),
});

const LINK_INVALID_PATH = "/entrar?aviso=link-invalido";

/**
 * Redirect que pode carregar cookie de sessão nova: nunca reaproveitado por CDN/cache (SR-FE-61).
 * Os cookies gravados pelo cliente Supabase via `cookies()` (next/headers) entram nesta mesma resposta.
 */
function redirectTo(path: string, request: NextRequest): NextResponse {
  const response = NextResponse.redirect(new URL(path, request.nextUrl.origin), 307);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Retorno dos links de e-mail (auth.md › `/auth/callback`; SR-FE-09): `code` (PKCE) → `exchangeCodeForSession`, ou
 * `token_hash` + `type` → `verifyOtp`. O destino `next` passa SEMPRE por `safeRedirectPath` (padrão `/inicio`).
 * Qualquer falha → `/entrar?aviso=link-invalido`. Os cookies da sessão nova saem nesta mesma resposta.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const parsed = callbackSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return redirectTo(LINK_INVALID_PATH, request);

  const { code, token_hash: tokenHash, type, next } = parsed.data;
  const destination = safeRedirectPath(next);

  let ok = false;
  try {
    const supabase = await createClient();
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      ok = !error;
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type satisfies EmailOtpType,
      });
      ok = !error;
    }
  } catch {
    ok = false;
  }

  return redirectTo(ok ? destination : LINK_INVALID_PATH, request);
}
