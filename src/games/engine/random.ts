// src/games/engine/random.ts — PRNG determinístico (contrato O2-FE-02 §4).
// Proibido Math.random() na lógica dos jogos: só o motor gera a semente (crypto.getRandomValues).

/** Gerador de números em [0, 1). */
export type Rng = () => number;

/** mulberry32 sobre `seed >>> 0`. */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a de 32 bits (uint32) sobre as unidades UTF-16 do texto. */
export function seedFromString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Inteiro em 0..maxExclusive-1 (0 quando maxExclusive ≤ 1). */
export function randomInt(rng: Rng, maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  return Math.floor(rng() * Math.floor(maxExclusive));
}

/** Fisher–Yates; devolve uma cópia embaralhada. */
export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(rng, i + 1);
    const tmp = copy[i] as T;
    copy[i] = copy[j] as T;
    copy[j] = tmp;
  }
  return copy;
}

/** `count` itens distintos (no máximo `items.length`), em ordem aleatória. */
export function sample<T>(rng: Rng, items: readonly T[], count: number): T[] {
  const n = Math.max(0, Math.min(Math.floor(count), items.length));
  return shuffle(rng, items).slice(0, n);
}
