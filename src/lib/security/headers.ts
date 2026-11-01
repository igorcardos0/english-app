// src/lib/security/headers.ts
// Fonte única dos cabeçalhos de segurança (docs/seguranca/threat-model.md §8.7). Módulo PURO (sem `server-only`,
// sem `next/headers`, sem alias `@/`): é importado por `next.config.ts` (build, via type stripping do Node — por isso
// o import relativo com extensão) e por `src/proxy.ts` (runtime).
import { THEME_INIT_SCRIPT_HASH } from "../theme/init-script.ts";

/** Rotas pré-renderizadas (SSG no CDN). Recebem a CSP SEM nonce via next.config `headers()`.
 *  Incluir uma rota aqui exige revisão de segurança (SR-FE-53): nada de conteúdo de usuário nela.
 *  Manter em sincronia com docs/frontend/rotas.md. */
export const STATIC_PATHS = ["/", "/termos", "/privacidade", "/offline"] as const;

/** Rotas de autenticação que carregariam o Cloudflare Turnstile (SR-FE-11). Desligado no MVP (D-A4): o proxy
 *  não liga a opção nesta onda; a lista fica pronta para quando o CAPTCHA entrar. */
export const TURNSTILE_PATHS = ["/entrar", "/cadastrar", "/recuperar-senha"] as const;

export type CspOptions = {
  /** Nonce por requisição (páginas dinâmicas). Ausente => política das páginas estáticas. */
  nonce?: string;
  /** true só em `next dev` (HMR/React exigem relaxamentos que NUNCA vão para produção). */
  isDev: boolean;
  /** NEXT_PUBLIC_SUPABASE_URL, ex.: https://<ref>.supabase.co (local: http://127.0.0.1:55321). */
  supabaseUrl: string;
  /** NEXT_PUBLIC_SITE_URL; https => adiciona upgrade-insecure-requests. */
  siteUrl: string;
  /** Libera Cloudflare Turnstile (só nas rotas de TURNSTILE_PATHS). */
  turnstile?: boolean;
  /** Endpoint same-origin de relatórios (fase Report-Only). */
  reportPath?: string;
};

const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/** Deriva as origens https:// e wss:// do projeto Supabase. Recusa curinga, caminho e http fora de loopback. */
export function supabaseOrigins(supabaseUrl: string, isDev: boolean): { http: string; ws: string } {
  const url = new URL(supabaseUrl);
  if (url.hostname.includes("*"))
    throw new Error("NEXT_PUBLIC_SUPABASE_URL: curinga não permitido na CSP");
  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL: use só a origem (sem caminho, query ou hash)");
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!isDev && url.protocol !== "https:" && !loopback) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL: https obrigatório fora do ambiente local");
  }
  return { http: url.origin, ws: `${url.protocol === "https:" ? "wss:" : "ws:"}//${url.host}` };
}

export function buildCsp(o: CspOptions): string {
  const supabase = supabaseOrigins(o.supabaseUrl, o.isDev);
  const site = new URL(o.siteUrl);

  const scriptSrc = o.nonce
    ? // Páginas dinâmicas. O root layout é estático e não lê o nonce (SR-FE-51): o script de tema (string
      // constante) é liberado pelo hash. Só aqui: hash/nonce desligariam o 'unsafe-inline' da política estática.
      ["'self'", `'nonce-${o.nonce}'`, THEME_INIT_SCRIPT_HASH, "'strict-dynamic'"]
    : ["'self'", "'unsafe-inline'"]; // páginas estáticas: o SSG do Next tem <script> inline sem nonce
  if (o.isDev) scriptSrc.push("'unsafe-eval'"); // React dev usa eval para stacks; nunca em produção
  if (o.turnstile) scriptSrc.push(TURNSTILE_ORIGIN); // ignorado por navegadores CSP3 (strict-dynamic); fallback CSP2

  const connectSrc = ["'self'", supabase.http, supabase.ws];
  if (o.isDev) connectSrc.push(`${site.protocol === "https:" ? "wss:" : "ws:"}//${site.host}`); // HMR

  const directives: Array<[string, string[]]> = [
    ["default-src", ["'self'"]],
    ["script-src", scriptSrc],
    ["style-src", ["'self'", "'unsafe-inline'"]], // risco aceito (ver §8): atributos style do React/Radix
    ["img-src", ["'self'", "data:", "blob:"]],
    ["font-src", ["'self'"]], // next/font hospeda as fontes do Google no próprio domínio
    ["connect-src", connectSrc],
    ["media-src", ["'none'"]], // o app não tem áudio/vídeo
    ["worker-src", ["'self'"]], // public/sw.js; lottie light sem Web Worker
    ["manifest-src", ["'self'"]],
    ["frame-src", o.turnstile ? [TURNSTILE_ORIGIN] : ["'none'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'none'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
  if (o.reportPath) directives.push(["report-uri", [o.reportPath]]);

  const parts = directives.map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!o.isDev && site.protocol === "https:") parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** Cabeçalhos estáticos aplicados a todas as respostas (next.config `headers()`). */
export const baseSecurityHeaders: Array<{ key: string; value: string }> = [
  // Sem `preload` até a decisão de domínio próprio (Onda 5).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: [
      "camera=()",
      "microphone=()",
      "geolocation=()",
      "accelerometer=()",
      "gyroscope=()",
      "magnetometer=()",
      "payment=()",
      "usb=()",
      "serial=()",
      "hid=()",
      "midi=()",
      "display-capture=()",
      "screen-wake-lock=()",
      "xr-spatial-tracking=()",
      "browsing-topics=()",
      "fullscreen=(self)",
    ].join(", "),
  },
];

/** CSP própria do service worker (`/sw.js`): só a própria origem. */
export const SERVICE_WORKER_CSP = "default-src 'self'; script-src 'self'; connect-src 'self'";

/** Nome do cabeçalho conforme a fase do rollout (CSP_MODE=report-only|enforce; padrão enforce). */
export function cspHeaderName(mode: string | undefined): string {
  return mode === "report-only" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
}
