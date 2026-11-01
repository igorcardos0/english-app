// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildOfflineHtml,
  extractOfflineTokens,
  inlineMascotSvg,
  MASCOT_PX,
  OFFLINE_COPY,
  resolveValue,
} from "./offline-html";

const ROOT = process.cwd();
const TOKENS_CSS = readFileSync(join(ROOT, "src/styles/tokens.css"), "utf8");
const MASCOT_SVG = readFileSync(join(ROOT, "public/brand/mascot/svg/bit-sleeping.svg"), "utf8");
const html = buildOfflineHtml({ tokensCss: TOKENS_CSS, mascotSvg: MASCOT_SVG });

describe("resolveValue", () => {
  const vars = new Map([
    ["--a", "#111"],
    ["--b", "var(--a)"],
    ["--shadow", "2px 2px 0px 0px var(--b)"],
  ]);

  it("resolves nested references", () => {
    expect(resolveValue("var(--shadow)", vars)).toBe("2px 2px 0px 0px #111");
  });

  it("uses the fallback when the variable is unknown", () => {
    expect(resolveValue('var(--font-x, "Nunito"), sans-serif', vars)).toBe('"Nunito", sans-serif');
  });

  it("throws for an unknown variable without fallback", () => {
    expect(() => resolveValue("var(--missing)", vars)).toThrow(/--missing/);
  });
});

describe("extractOfflineTokens", () => {
  const tokens = extractOfflineTokens(TOKENS_CSS);

  it("reads the canvas color of both themes from tokens.css", () => {
    expect(tokens.light.bg).toBe("#F6F4FF");
    expect(tokens.dark.bg).toBe("#14122B");
  });

  it("produces only literal values (no var())", () => {
    for (const value of [...Object.values(tokens.light), ...Object.values(tokens.dark)]) {
      expect(value).not.toContain("var(");
    }
  });

  it("puts the mascot on the light plate only in the dark theme", () => {
    expect(tokens.dark.plate).toBe("#E7E9FF");
    expect(tokens.light.plate).not.toBe(tokens.dark.plate);
  });
});

describe("inlineMascotSvg", () => {
  it("scales the 37-px grid by an integer factor inside art-lg and hides it from AT", () => {
    const svg = inlineMascotSvg(MASCOT_SVG);
    expect(MASCOT_PX).toBe(185);
    expect(svg).toMatch(
      /^<svg[^>]* width="185" height="185" aria-hidden="true" focusable="false">/,
    );
    expect(svg.match(/<svg/g)).toHaveLength(1);
  });

  it.each([
    "<svg><script>alert(1)</script></svg>",
    '<svg onload="alert(1)"></svg>',
    '<svg><a href="javascript:alert(1)"></a></svg>',
    "<div></div>",
  ])("rejects unexpected content: %s", (svg) => {
    expect(() => inlineMascotSvg(svg)).toThrow();
  });
});

describe("buildOfflineHtml", () => {
  it("is a complete pt-BR document with the exact microcopy", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain(`<title>${OFFLINE_COPY.title}</title>`);
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html).toContain("<h1>Sem internet por aqui</h1>");
    expect(html).toContain(
      "O BitEnglish precisa de conexão para carregar suas etapas e salvar seu progresso.",
    );
    expect(html).toContain('<button type="button" id="retry">Tentar de novo</button>');
    expect(html).toContain('"Ainda sem conexão. Confira o Wi-Fi ou os dados móveis."');
    expect(html).toContain('"Conectado! Carregando…"');
    expect(html).toContain('<p id="status" role="status"></p>');
  });

  it("is self-contained: no external stylesheet, script, font or image", () => {
    expect(html).not.toMatch(/<link\b/i);
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<img\b/i);
    expect(html).not.toMatch(/url\(/i);
    // Única URL absoluta permitida: o namespace XML do SVG (não é requisição).
    expect(html).not.toMatch(/https?:\/\/(?!www\.w3\.org\/2000\/svg")/i);
    expect(html.match(/<svg/g)).toHaveLength(1);
    expect(html.match(/<script>/g)).toHaveLength(1);
    expect(html.match(/<style>/g)).toHaveLength(1);
  });

  it("follows the system theme with literal token values", () => {
    expect(html).toContain("@media (prefers-color-scheme:dark)");
    expect(html).toContain("--bg:#F6F4FF");
    expect(html).toContain("--bg:#14122B");
    expect(html).not.toContain("var(--bt-");
  });

  it("keeps the inline script minimal: retry + online event, no framework", () => {
    const script = html.slice(html.indexOf("<script>") + 8, html.indexOf("</script>"));
    expect(script).toContain('addEventListener("online"');
    expect(script).toContain("location.reload()");
    expect(script).toContain('method:"HEAD"');
    expect(script).not.toMatch(/eval|new Function|innerHTML|document\.write|import\(/);
    expect(script.length).toBeLessThan(1200);
  });

  it("is not indexed", () => {
    expect(html).toContain('<meta name="robots" content="noindex">');
  });
});
