import { describe, expect, it } from "vitest";
import { createRng, randomInt, sample, seedFromString, shuffle } from "./random";

describe("random", () => {
  it("createRng é determinístico e fica em [0, 1)", () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 50 }, () => a());
    const seqB = Array.from({ length: 50 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(createRng(43)()).not.toBe(seqA[0]);
  });

  it("createRng trata semente negativa/fracionária como uint32", () => {
    expect(createRng(-1)()).toBe(createRng(0xffffffff)());
  });

  it("seedFromString é FNV-1a 32 bits", () => {
    expect(seedFromString("")).toBe(0x811c9dc5);
    expect(seedFromString("a")).toBe(0xe40c292c);
    expect(seedFromString("foobar")).toBe(0xbf9cf968);
  });

  it("randomInt respeita os limites", () => {
    const rng = createRng(7);
    for (let i = 0; i < 200; i += 1) {
      const n = randomInt(rng, 5);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(5);
      expect(Number.isInteger(n)).toBe(true);
    }
    expect(randomInt(rng, 1)).toBe(0);
    expect(randomInt(rng, 0)).toBe(0);
  });

  it("shuffle devolve cópia com os mesmos itens e não muta a entrada", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(createRng(1), input);
    expect(out).not.toBe(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort()).toEqual(input);
    expect(shuffle(createRng(1), input)).toEqual(out);
  });

  it("sample devolve count itens distintos (≤ length)", () => {
    const input = ["a", "b", "c", "d"];
    const two = sample(createRng(3), input, 2);
    expect(two).toHaveLength(2);
    expect(new Set(two).size).toBe(2);
    expect(sample(createRng(3), input, 10)).toHaveLength(4);
    expect(sample(createRng(3), input, -1)).toEqual([]);
  });
});
