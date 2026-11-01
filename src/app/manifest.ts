import type { MetadataRoute } from "next";

/**
 * `color.bg.canvas` do tema claro (Cloud White, `--bt-color-bg-canvas` em src/styles/tokens.css). O manifest não aceita
 * `var()`: literal conferido contra os tokens pelo `manifest.test.ts`.
 */
export const MANIFEST_CANVAS_COLOR = "#F6F4FF";

/** Web App Manifest (PWA instalável, RF-22). Gerado no build (rota estática `/manifest.webmanifest`). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "BitEnglish",
    short_name: "BitEnglish",
    description:
      "Aprenda vocabulário de inglês jogando 5 minutos por dia. 12 mini-jogos, sequência, ranking e turmas. Grátis.",
    lang: "pt-BR",
    dir: "ltr",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    background_color: MANIFEST_CANVAS_COLOR,
    theme_color: MANIFEST_CANVAS_COLOR,
    categories: ["education", "games"],
    icons: [
      { src: "/brand/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/brand/pwa/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
