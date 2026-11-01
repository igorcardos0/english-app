// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { z } from "./zod";

const SRC = join(process.cwd(), "src");
const ZOD_MODULE = join("src", "lib", "zod.ts");
// Importação de VALOR direto do pacote (type-only é permitido: não constrói schema).
const DIRECT_VALUE_IMPORT = /^\s*import\s+(?!type\b)[^;]*\bfrom\s+["']zod(?:\/[^"']*)?["']/m;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("src/lib/zod", () => {
  it("liga o modo jitless (sem sonda new Function sob a CSP sem 'unsafe-eval')", () => {
    expect(z.config().jitless).toBe(true);
  });

  it("é o único ponto que importa valores do pacote zod em src/", () => {
    const offenders = sourceFiles(SRC)
      .map((path) => relative(process.cwd(), path))
      .filter((path) => path !== ZOD_MODULE && !path.endsWith(`.test.ts`))
      .filter((path) => DIRECT_VALUE_IMPORT.test(readFileSync(path, "utf8")))
      .map((path) => path.split(sep).join("/"));

    expect(offenders).toEqual([]);
  });
});
