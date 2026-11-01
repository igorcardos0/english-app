// src/proxy.ts — Next.js 16 (substitui o antigo middleware.ts). Duas responsabilidades no MESMO arquivo:
// (1) nonce + CSP por requisição nas páginas dinâmicas; (2) refresh de sessão do @supabase/ssr.
// A CSP é aplicada na resposta FINAL (a que o setAll construiu por último, ou o redirect) e os
// cookies/cabeçalhos do Supabase são preservados: nenhuma responsabilidade apaga a outra.
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { STATIC_PATHS, TURNSTILE_PATHS, buildCsp, cspHeaderName } from '@/lib/security/headers';

const STATIC = new Set<string>(STATIC_PATHS);
const TURNSTILE = new Set<string>(TURNSTILE_PATHS);
const PROTECTED_PREFIXES = ['/inicio', '/estudar', '/revisao', '/jogos', '/ranking', '/chat', '/perfil', '/admin'];

function createNonce(): string {
  const bytes = new Uint8Array(16); // 128 bits
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Páginas estáticas: CSP sem nonce vem do next.config; sem sessão aqui (mantém o SSG/CDN).
  if (STATIC.has(path)) return NextResponse.next();

  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === 'development',
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL!,
    turnstile: TURNSTILE.has(path),
    reportPath: process.env.CSP_MODE === 'report-only' ? '/api/csp-report' : undefined,
  });
  const cspHeader = cspHeaderName(process.env.CSP_MODE);

  // Recria os cabeçalhos da requisição a cada chamada: request.cookies.set() (no setAll) altera
  // request.headers, então uma cópia feita antes ficaria com cookies velhos.
  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set('x-nonce', nonce);
    headers.set(cspHeader, csp); // o Next lê o nonce deste cabeçalho DA REQUISIÇÃO ao renderizar
    return NextResponse.next({ request: { headers } });
  };

  let response = forward();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, cacheHeaders) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = forward();
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          // Cache-Control/Expires/Pragma do @supabase/ssr: resposta que grava sessão nunca vai ao CDN.
          Object.entries(cacheHeaders).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Nada entre createServerClient e getClaims (padrão do @supabase/ssr).
  const { data } = await supabase.auth.getClaims();

  // Redirect de UX apenas; a autorização real fica no servidor (DAL requireUser/requireAdmin, SR-FE-05..07).
  if (!data?.claims && PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = '/entrar';
    url.search = '';
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie)); // preserva cookies do Supabase
    ['cache-control', 'expires', 'pragma'].forEach((h) => {
      const v = response.headers.get(h);
      if (v) redirect.headers.set(h, v);
    });
    response = redirect;
  }

  response.headers.set(cspHeader, csp);
  return response;
}

export const config = {
  matcher: [
    // Tudo, exceto assets estáticos, imagens otimizadas, service worker, manifest e arquivos públicos.
    '/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|brand/|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|json|txt|xml)$).*)',
  ],
};
