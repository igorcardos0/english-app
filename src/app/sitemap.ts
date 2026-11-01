import type { MetadataRoute } from "next";

import { TERMS_UPDATED_AT } from "@/lib/legal/types";

import { siteUrl } from "./(marketing)/seo";

/** "DD/MM/AAAA" (data exibida nos Termos/Privacidade) → Date em UTC. */
function parseBrazilianDate(value: string): Date {
  const [day, month, year] = value.split("/").map(Number);
  if (!day || !month || !year) throw new Error(`TERMS_UPDATED_AT inválida: ${value}`);
  return new Date(Date.UTC(year, month - 1, day));
}

/** sitemap.xml (estático): só as 3 páginas públicas indexáveis. Sem data de build (não muda a cada deploy). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const legalUpdatedAt = parseBrazilianDate(TERMS_UPDATED_AT);
  return [
    { url: `${base}/` },
    { url: `${base}/termos`, lastModified: legalUpdatedAt },
    { url: `${base}/privacidade`, lastModified: legalUpdatedAt },
  ];
}
