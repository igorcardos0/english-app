// Leitura do pacote (content/levels/*.json), da 2ª passada (content/review/coherence.json) e caminhos padrão.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Pasta content/ (este arquivo está em content/lib/). */
export const CONTENT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_ROOT = resolve(CONTENT_DIR, "..");
export const DEFAULT_LEVELS_DIR = join(CONTENT_DIR, "levels");
export const DEFAULT_SCHEMA_PATH = join(CONTENT_DIR, "schema.json");
export const DEFAULT_REVIEW_PATH = join(CONTENT_DIR, "review", "coherence.json");
export const DEFAULT_REPORTS_DIR = join(CONTENT_DIR, "reports");
export const DEFAULT_SEED_PATH = join(REPO_ROOT, "supabase", "seed", "content.sql");

export interface LoadedFile {
  /** Nome do arquivo (ex.: l1.json). */
  name: string;
  /** Caminho para exibição: relativo à raiz do repositório quando está dentro dele, com "/". */
  display: string;
  /** JSON parseado, ou undefined se o JSON é inválido. */
  data: unknown;
  parseError: string | null;
}

export function displayPath(absPath: string): string {
  const rel = relative(REPO_ROOT, absPath);
  const shown = rel.startsWith("..") || rel === "" ? absPath : rel;
  return shown.replace(/\\/g, "/");
}

/** Lê os *.json da pasta de níveis, em ordem de nome. Pasta inexistente = lista vazia. */
export function loadLevelFiles(dir: string): LoadedFile[] {
  if (!existsSync(dir)) return [];
  const names = readdirSync(dir)
    .filter((n) => n.endsWith(".json"))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return names.map((name) => {
    const abs = join(dir, name);
    const raw = readFileSync(abs, "utf8");
    try {
      return {
        name,
        display: displayPath(abs),
        data: JSON.parse(raw.replace(/^\uFEFF/, "")) as unknown,
        parseError: null,
      };
    } catch (err) {
      return {
        name,
        display: displayPath(abs),
        data: undefined,
        parseError: (err as Error).message,
      };
    }
  });
}

export function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, "")) as unknown;
}

/** coherence.json: undefined quando o arquivo não existe (todos os itens ficam sem veredicto). */
export function loadCoherence(path: string): unknown {
  if (!existsSync(path)) return undefined;
  return readJson(path);
}
