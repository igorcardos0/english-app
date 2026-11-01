// JSON canônico + SHA-256 (docs/dados/conteudo.md §3 e §8.3).
// JSON canônico = chaves de objeto ordenadas recursivamente (ordem de unidade de código, a do Array.sort padrão),
// sem espaços; strings e números serializados como no JSON.stringify.

import { createHash } from "node:crypto";

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    const out = JSON.stringify(value);
    if (out === undefined) {
      throw new TypeError(`valor não serializável em JSON: ${typeof value}`);
    }
    return out;
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",")}}`;
}

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * package_sha256 (§3): SHA-256 da concatenação, em ordem de nome de arquivo, do JSON canônico de cada
 * levels/*.json depois de JSON.parse.
 */
export function packageSha256(files: ReadonlyArray<{ name: string; data: unknown }>): string {
  const ordered = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return sha256Hex(ordered.map((f) => canonicalJson(f.data)).join(""));
}

/** Hash de item da 2ª passada (V16): SHA-256 do JSON canônico do objeto palavra ou frase, como está no arquivo. */
export function itemHash(item: unknown): string {
  return sha256Hex(canonicalJson(item));
}
