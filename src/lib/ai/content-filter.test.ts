// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { containsContactInfo, containsProfanity, PROFANITY_TERMS } from "./content-filter";

describe("AI content filter", () => {
  it("covers every seed term of public.profanity_terms (reuses the word-search list)", () => {
    const sql = readFileSync(
      join(process.cwd(), "supabase/migrations/20261029120400_chat.sql"),
      "utf8",
    );
    const block = sql.slice(sql.indexOf("insert into public.profanity_terms"));
    const seed = [
      ...block.slice(0, block.indexOf(";")).matchAll(/\('([a-z ]+)', '(?:pt|en)'\)/g),
    ].map((m) => m[1]);
    expect(seed.length).toBeGreaterThan(60);
    for (const term of seed) expect(PROFANITY_TERMS.has(term!), term).toBe(true);
  });

  it("matches whole words after normalization (accents, leet, spaced letters)", () => {
    expect(containsProfanity("Que PORRA é essa")).toBe(true);
    expect(containsProfanity("f.d.p")).toBe(true);
    expect(containsProfanity("sh1t")).toBe(true);
    expect(containsProfanity("desgraçado")).toBe(true);
    expect(containsProfanity("I passed the class")).toBe(false); // "ass" não é termo
    expect(containsProfanity("computador")).toBe(false);
  });

  it("detects contact info", () => {
    expect(containsContactInfo("me add: ana@mail.com")).toBe(true);
    expect(containsContactInfo("liga 11 98765-4321")).toBe(true);
    expect(containsContactInfo("veja https://x.io")).toBe(true);
    expect(containsContactInfo("site meusite.com.br")).toBe(true);
    expect(containsContactInfo("I have 3 cats and 2 dogs")).toBe(false);
  });
});
