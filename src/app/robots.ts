import type { MetadataRoute } from "next";

import { PROTECTED_PREFIXES } from "@/lib/security/protected-routes";

import { isIndexable, siteUrl } from "./(marketing)/seo";

/** Rotas de autenticação e utilitárias: sem valor de busca (e algumas com tokens na URL). */
const NON_INDEXABLE_PUBLIC = [
  "/api/",
  "/auth/",
  "/entrar",
  "/cadastrar",
  "/verificar-email",
  "/recuperar-senha",
  "/redefinir-senha",
  "/conta-bloqueada",
  "/offline",
  "/t/",
] as const;

/** Disallow por prefixo; `/u` vira `/u/` para não bloquear outras rotas que começam com "u". */
export const DISALLOWED_PATHS = [
  ...PROTECTED_PREFIXES.map((prefix) => (prefix === "/u" ? "/u/" : prefix)),
  ...NON_INDEXABLE_PUBLIC,
];

/** robots.txt (estático). Indexáveis: `/`, `/termos`, `/privacidade`. Preview (staging): bloqueia tudo. */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: ["/", "/termos", "/privacidade"], disallow: DISALLOWED_PATHS },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
