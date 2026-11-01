import type { Metadata } from "next";

import { getPublicEnv, getServerEnv } from "@/lib/env";

/**
 * SEO técnico da parte pública (só páginas estáticas: nada aqui lê requisição, cookies ou cabeçalhos).
 * Valores lidos da env no BUILD (cada ambiente da Vercel tem o próprio build).
 */
export const SITE_NAME = "BitEnglish";

/** URL pública do site (sem barra no final), base de canonical, Open Graph, sitemap e robots. */
export function siteUrl(): string {
  return getPublicEnv().NEXT_PUBLIC_SITE_URL;
}

/** Preview (staging) nunca é indexado: robots.txt bloqueia tudo e as páginas saem com `noindex`. */
export function isIndexable(): boolean {
  return getServerEnv().VERCEL_ENV !== "preview";
}

/** Imagem padrão de compartilhamento: ícone do app (estático, `public/brand/pwa`). */
export const DEFAULT_OG_IMAGE = {
  url: "/brand/pwa/app-icon-1024.png",
  width: 1024,
  height: 1024,
  alt: "BitEnglish",
  type: "image/png",
} as const;

/** Open Graph padrão (o Next substitui o objeto inteiro quando uma página define o seu: repita a base). */
export const DEFAULT_OPEN_GRAPH = {
  siteName: SITE_NAME,
  locale: "pt_BR",
  type: "website",
  images: [DEFAULT_OG_IMAGE],
} satisfies NonNullable<Metadata["openGraph"]>;

/** Metadata única de uma página pública: title (≤ 60), description (≤ 155), canonical, Open Graph e Twitter. */
export function publicPageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  /** true = `title` já é o título completo (sem o sufixo " · BitEnglish"). */
  absoluteTitle?: boolean;
}): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${SITE_NAME}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { ...DEFAULT_OPEN_GRAPH, title: fullTitle, description, url: path },
    twitter: { card: "summary", title: fullTitle, description, images: [DEFAULT_OG_IMAGE.url] },
  };
}
