import { describe, expect, it } from "vitest";

import { PRIVACY } from "./privacy";
import { TERMS } from "./terms";

/** Termos e Política (RF-23): âncoras únicas para o sumário e nenhum bloco vazio. */
describe.each([
  ["TERMS", TERMS],
  ["PRIVACY", PRIVACY],
])("%s", (_name, doc) => {
  it("has a title, an intro and sections with unique anchor ids", () => {
    expect(doc.title.length).toBeGreaterThan(5);
    expect(doc.intro.length).toBeGreaterThan(20);
    const ids = doc.sections.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("has no empty paragraph or list", () => {
    for (const section of doc.sections) {
      expect(section.blocks.length).toBeGreaterThan(0);
      for (const block of section.blocks) {
        if (block.kind === "p") expect(block.text.trim()).not.toBe("");
        else expect(block.items.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("public audience (RF-23 / modelo.md §15)", () => {
  it("both documents state the 18+ rule", () => {
    const text = (doc: typeof TERMS) =>
      doc.sections
        .flatMap((s) => s.blocks.flatMap((b) => (b.kind === "p" ? [b.text] : [...b.items])))
        .join(" ");
    expect(text(TERMS)).toMatch(/18 anos/);
    expect(text(PRIVACY)).toMatch(/18 anos/);
  });
});
