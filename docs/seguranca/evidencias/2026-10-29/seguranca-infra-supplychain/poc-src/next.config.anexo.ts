import type { NextConfig } from "next";

import { assertValidEnv, EnvValidationError } from "./src/lib/env.ts";
import { STATIC_PATHS, baseSecurityHeaders, buildCsp, cspHeaderName } from "./src/lib/security/headers.ts";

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
// CSP das páginas ESTÁTICAS (SSG no CDN): sem nonce, montada no build a partir da env já validada.
const staticCsp = buildCsp({
  isDev,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL!,
  reportPath: process.env.CSP_MODE === "report-only" ? "/api/csp-report" : undefined,
});
const cspHeader = cspHeaderName(process.env.CSP_MODE);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      { source: "/:path*", headers: baseSecurityHeaders },
      ...STATIC_PATHS.map((source) => ({ source, headers: [{ key: cspHeader, value: staticCsp }] })),
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'; connect-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
