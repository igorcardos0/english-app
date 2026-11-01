// Rotas que exigem sessão no `src/proxy.ts` (docs/frontend/rotas.md). Módulo puro.
// É só o redirect de UX: a autorização real fica no DAL (`requireUser`/`requireAdmin`, SR-FE-05..07).

export const PROTECTED_PREFIXES = [
  "/inicio",
  "/estudar",
  "/revisao",
  "/jogos",
  "/ranking",
  "/chat",
  "/perfil",
  "/onboarding",
  "/turma",
  "/u",
  "/tutor",
  "/admin",
] as const;

/** Página de login para onde o proxy manda quem não tem sessão. */
export const SIGN_IN_PATH = "/entrar";

/** true para o prefixo exato ou qualquer subcaminho dele (`/u` casa `/u/abc`, não `/ultimo`). */
export function isProtectedPath(path: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Query do redirect para o login: `?voltar=<caminho+query atuais>`. O valor é codificado (um `&` da query
 * original não vira outro parâmetro), mas a `/` fica legível (`?voltar=/inicio`). O `/entrar` valida o
 * destino com `safeRedirectPath` (SR-FE-09) antes de usar.
 */
export function signInSearch(pathname: string, search: string): string {
  const target = `${pathname}${search}`;
  return `?voltar=${encodeURIComponent(target).replace(/%2F/gi, "/")}`;
}
