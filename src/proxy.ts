// src/proxy.ts — Next.js 16 (substitui o antigo middleware.ts). Duas responsabilidades no MESMO arquivo
// (threat-model §8.7, SR-FE-04/50–52):
// (1) nonce + CSP por requisição nas páginas dinâmicas; (2) refresh de sessão do @supabase/ssr.
// A CSP é aplicada na resposta FINAL (a que o setAll construiu por último, ou o redirect) e os
// cookies/cabeçalhos do Supabase são preservados: nenhuma responsabilidade apaga a outra.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getPublicEnv, getServerEnv } from "@/lib/env";
import { buildCsp, cspHeaderName, STATIC_PATHS, TURNSTILE_PATHS } from "@/lib/security/headers";
import { isProtectedPath, SIGN_IN_PATH, signInSearch } from "@/lib/security/protected-routes";

const STATIC = new Set<string>(STATIC_PATHS);
const TURNSTILE = new Set<string>(TURNSTILE_PATHS);
/** Turnstile desligado no MVP (docs/techlead/decisoes-autonomas.md, D-A4). Ligar exige o widget nas páginas de auth. */
const TURNSTILE_ENABLED = false;

function createNonce(): string {
  const bytes = new Uint8Array(16); // 128 bits
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Páginas estáticas: CSP sem nonce vem do next.config; sem sessão aqui (mantém o SSG/CDN).
  if (STATIC.has(path)) return NextResponse.next();

  const env = getPublicEnv();
  const cspMode = getServerEnv().CSP_MODE;
  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    siteUrl: env.NEXT_PUBLIC_SITE_URL,
    turnstile: TURNSTILE_ENABLED && TURNSTILE.has(path),
    reportPath: cspMode === "report-only" ? "/api/csp-report" : undefined,
  });
  const cspHeader = cspHeaderName(cspMode);

  // Recria os cabeçalhos da requisição a cada chamada: request.cookies.set() (no setAll) altera
  // request.headers, então uma cópia feita antes ficaria com cookies velhos.
  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set(cspHeader, csp); // o Next lê o nonce deste cabeçalho DA REQUISIÇÃO ao renderizar
    return NextResponse.next({ request: { headers } });
  };

  let response = forward();

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      // SR-FE-04: em https (Preview/Production) o cookie de sessão sai com Secure. O @supabase/ssr só define
      // Path=/ e SameSite=Lax por padrão; em http://localhost o Secure impediria o cookie de voltar.
      cookieOptions: { secure: new URL(env.NEXT_PUBLIC_SITE_URL).protocol === "https:" },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, cacheHeaders) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = forward();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Cache-Control/Expires/Pragma do @supabase/ssr: resposta que grava sessão nunca vai ao CDN.
          Object.entries(cacheHeaders).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Nada entre createServerClient e getClaims (padrão do @supabase/ssr).
  const { data } = await supabase.auth.getClaims();

  // Redirect de UX apenas; a autorização real fica no servidor (DAL requireUser/requireAdmin, SR-FE-05..07).
  if (!data?.claims && isProtectedPath(path)) {
    const url = request.nextUrl.clone();
    url.pathname = SIGN_IN_PATH;
    // Destino de volta = caminho + query atuais; o /entrar valida com safeRedirectPath (SR-FE-09).
    url.search = signInSearch(path, request.nextUrl.search);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie)); // preserva cookies do Supabase
    ["cache-control", "expires", "pragma"].forEach((h) => {
      const v = response.headers.get(h);
      if (v) redirect.headers.set(h, v);
    });
    // Redirect que depende da sessão nunca é reaproveitado por CDN/cache (sem setAll não há Cache-Control).
    if (!redirect.headers.has("cache-control"))
      redirect.headers.set("cache-control", "private, no-store");
    response = redirect;
  }

  response.headers.set(cspHeader, csp);
  return response;
}

export const config = {
  matcher: [
    // Tudo, exceto assets estáticos, imagens otimizadas, service worker, manifest, arquivos públicos
    // e a rota de cron (autenticada só pelo Bearer CRON_SECRET; a Vercel não segue redirect — SR-FE-19).
    "/((?!_next/static|_next/image|api/cron/|favicon.ico|sw.js|manifest.webmanifest|brand/|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|json|txt|xml)$).*)",
  ],
};
