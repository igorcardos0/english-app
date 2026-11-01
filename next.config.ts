import type { NextConfig } from "next";

import { assertValidEnv, EnvValidationError } from "./src/lib/env.ts";
import {
  baseSecurityHeaders,
  buildCsp,
  cspHeaderName,
  SERVICE_WORKER_CSP,
  STATIC_PATHS,
} from "./src/lib/security/headers.ts";

// Fail-fast: `next dev`, `next build`, `next start` e `next typegen` carregam este arquivo depois de
// ler os arquivos .env*. Variável ausente ou inválida encerra o processo com a lista de problemas
// (somente nomes e motivos, nunca valores).
try {
  assertValidEnv(process.env);
} catch (error) {
  if (error instanceof EnvValidationError) {
    console.error(`\n${error.message}\n`);
    process.exit(1);
  }
  throw error;
}

const isDev = process.env.NODE_ENV === "development";
// CSP das páginas ESTÁTICAS (SSG no CDN): sem nonce, montada no build a partir da env já validada acima.
// As páginas dinâmicas recebem a CSP com nonce em src/proxy.ts (threat-model §8.2/§8.7).
const staticCsp = buildCsp({
  isDev,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL!,
  reportPath: process.env.CSP_MODE === "report-only" ? "/api/csp-report" : undefined,
});
const cspHeader = cspHeaderName(process.env.CSP_MODE);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Impede o `next dev` de criar/alterar AGENTS.md na raiz (arquivo fora do escopo da infra).
  // O dono do app (lead-frontend) pode reativar se o time quiser as instruções gerenciadas.
  agentRules: false,
  // Sem source maps públicos dos chunks do navegador (SR-FE-66).
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: "/:path*", headers: baseSecurityHeaders },
      ...STATIC_PATHS.map((source) => ({
        source,
        headers: [{ key: cspHeader, value: staticCsp }],
      })),
      {
        // Service worker: nunca em cache (atualização rápida) e com CSP própria (SR-FE-62).
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: SERVICE_WORKER_CSP },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      // Navegadores e crawlers pedem /favicon.ico na raiz mesmo com <link rel="icon">: serve o asset da marca
      // (public/brand/pwa/) em vez de cair na rota dinâmica de 404.
      { source: "/favicon.ico", destination: "/brand/pwa/favicon.ico" },
    ];
  },
};

export default nextConfig;
