import { readFileSync } from "node:fs";
import { join } from "node:path";

import { buildOfflineHtml } from "./offline-html";

/**
 * `/offline` — página offline do PWA (pwa.md), servida pelo service worker quando uma navegação falha sem rede.
 * ESTÁTICA (gerada no build, em STATIC_PATHS, CSP sem nonce): sem cookies, cabeçalhos nem dado de usuário (SR-FE-53).
 * Lê src/styles/tokens.css e o SVG do mascote só no build (somente leitura).
 */
export const dynamic = "force-static";

export function GET(): Response {
  const root = process.cwd();
  const html = buildOfflineHtml({
    tokensCss: readFileSync(join(root, "src", "styles", "tokens.css"), "utf8"),
    mascotSvg: readFileSync(
      join(root, "public", "brand", "mascot", "svg", "bit-sleeping.svg"),
      "utf8",
    ),
  });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
