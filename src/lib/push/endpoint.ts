/**
 * Validador do endpoint Web Push (SR-FE-21, SR-DA-43) — módulo puro, sem Zod. Usado ao salvar a inscrição
 * (Server Action) e de novo no envio (rota de cron), antes de qualquer POST: o servidor nunca faz requisição para
 * um host fora da allow-list dos serviços de push (anti-SSRF, T-PUSH-03).
 */
export const PUSH_ENDPOINT_MAX_LENGTH = 1000;
/** Ponto P-256 não comprimido (65 bytes) em base64url sem padding. */
export const P256DH_LENGTH = 87;
/** Segredo de autenticação (16 bytes) em base64url sem padding. */
export const AUTH_KEY_LENGTH = 22;

const BASE64URL = /^[A-Za-z0-9_-]+$/;
/** Rótulo DNS: letras minúsculas, dígitos e hífen (sem hífen nas pontas). */
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Hosts exatos. */
const EXACT_HOSTS: ReadonlySet<string> = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
]);
/** Sufixos: o host precisa terminar com ".<sufixo>" (ex.: "web.push.apple.com"), nunca ser só o sufixo enganoso. */
const HOST_SUFFIXES: readonly string[] = ["push.apple.com", "notify.windows.com"];

function isValidHostname(host: string): boolean {
  if (host.length === 0 || host.length > 253) return false;
  const labels = host.split(".");
  return labels.length >= 2 && labels.every((label) => LABEL.test(label));
}

/** Host na allow-list (FCM, Mozilla, Apple `*.push.apple.com`, WNS `*.notify.windows.com`). */
export function isAllowedPushHost(host: string): boolean {
  if (!isValidHostname(host)) return false;
  if (EXACT_HOSTS.has(host)) return true;
  return HOST_SUFFIXES.some((suffix) => host.endsWith(`.${suffix}`));
}

/**
 * Endpoint aceito: `https:`, sem usuário/senha, porta padrão, host da allow-list (o que já exclui IP literal,
 * `localhost` e sufixo enganoso como `fcm.googleapis.com.evil.example`), sem fragmento, ≤ 1000 caracteres.
 */
export function isAllowedPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length === 0) return false;
  if (endpoint.length > PUSH_ENDPOINT_MAX_LENGTH) return false;
  if (!endpoint.startsWith("https://")) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username !== "" || url.password !== "") return false;
  if (url.port !== "") return false; // "" = porta padrão (443); ":443" explícito é normalizado para ""
  if (url.hash !== "") return false;
  // `new URL` já põe o host em minúsculas e converte IDN para punycode; IP literal falha no `isValidHostname`
  // (IPv4 vira rótulos numéricos e é recusado abaixo; IPv6 vem entre colchetes).
  const host = url.hostname;
  if (/^[\d.]+$/.test(host) || host.startsWith("[")) return false;
  if (!isAllowedPushHost(host)) return false;
  // O banco exige `^https://<host>/` (barra logo depois do host): sem userinfo nem porta no texto original.
  return endpoint.startsWith(`https://${host}/`);
}

export function isValidP256dh(value: unknown): value is string {
  return typeof value === "string" && value.length === P256DH_LENGTH && BASE64URL.test(value);
}

export function isValidAuthKey(value: unknown): value is string {
  return typeof value === "string" && value.length === AUTH_KEY_LENGTH && BASE64URL.test(value);
}
