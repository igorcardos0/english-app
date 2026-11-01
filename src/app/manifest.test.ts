// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import manifest, { MANIFEST_CANVAS_COLOR } from "./manifest";

describe("manifest", () => {
  const m = manifest();

  it("uses color.bg.canvas (light) from tokens.css", () => {
    const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");
    const canvas = /:root \{[^}]*--bt-color-bg-canvas:\s*([^;]+);/.exec(css)?.[1];
    expect(canvas).toBe(MANIFEST_CANVAS_COLOR);
    expect(m.background_color).toBe(canvas);
    expect(m.theme_color).toBe(canvas);
  });

  it("is installable: name, start_url, scope, standalone and 192/512/maskable icons that exist", () => {
    expect(m).toMatchObject({
      name: "BitEnglish",
      short_name: "BitEnglish",
      lang: "pt-BR",
      start_url: "/inicio",
      scope: "/",
      display: "standalone",
    });
    expect(m.icons?.map((icon) => [icon.src, icon.sizes, icon.purpose])).toEqual([
      ["/brand/pwa/icon-192.png", "192x192", "any"],
      ["/brand/pwa/icon-512.png", "512x512", "any"],
      ["/brand/pwa/icon-maskable-512.png", "512x512", "maskable"],
    ]);
    for (const icon of m.icons ?? []) {
      expect(() => readFileSync(join(process.cwd(), "public", icon.src))).not.toThrow();
    }
  });
});
