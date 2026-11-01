import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { THEME_INIT_SCRIPT, THEME_INIT_SCRIPT_HASH } from "./init-script";
import { MOTION_STORAGE_KEY, THEME_STORAGE_KEY } from "./preferences";

describe("THEME_INIT_SCRIPT", () => {
  it("has a CSP hash that matches the exact script content", () => {
    const digest = createHash("sha256").update(THEME_INIT_SCRIPT, "utf8").digest("base64");
    expect(THEME_INIT_SCRIPT_HASH).toBe(`'sha256-${digest}'`);
  });

  it("reads only the theme/motion keys from localStorage, inside try/catch", () => {
    expect(THEME_INIT_SCRIPT).toContain(`localStorage.getItem("${THEME_STORAGE_KEY}")`);
    expect(THEME_INIT_SCRIPT).toContain(`localStorage.getItem("${MOTION_STORAGE_KEY}")`);
    expect(THEME_INIT_SCRIPT).toMatch(/try\{.*\}catch\(e\)\{\}/);
    expect(THEME_INIT_SCRIPT).not.toMatch(/location|cookie|innerHTML|eval|fetch/);
  });

  it("applies data-theme and data-motion to <html> before paint", () => {
    const root = document.documentElement;
    root.removeAttribute("data-theme");
    root.removeAttribute("data-motion");
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    localStorage.setItem(MOTION_STORAGE_KEY, "reduce");

    new Function(THEME_INIT_SCRIPT)();

    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.motion).toBe("reduce");

    root.removeAttribute("data-theme");
    root.removeAttribute("data-motion");
    localStorage.setItem(THEME_STORAGE_KEY, "<img onerror=alert(1)>");
    localStorage.setItem(MOTION_STORAGE_KEY, "system");
    new Function(THEME_INIT_SCRIPT)();
    expect(root.hasAttribute("data-theme")).toBe(false);
    expect(root.hasAttribute("data-motion")).toBe(false);
    localStorage.clear();
  });
});
