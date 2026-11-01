import { describe, expect, it } from "vitest";

import type { GameContent, GameWord } from "@/games/engine/types";
import { FIXTURE_STAGE_KEYS, stageFixture } from "@/games/testing/fixtures";

import {
  buildWordSearchRound,
  evaluateSelection,
  generateGrid,
  isWordSearchWord,
  letterAt,
  lineBetween,
  nextHintIndex,
  WS_BLOCKED_TERMS,
  WS_SIZE,
  type WordSearchData,
} from "./logic";

function word(en: string, id = en): GameWord {
  return {
    id,
    key: en,
    en,
    pt: `pt-${en}`,
    partOfSpeech: "noun",
    emoji: null,
    exampleEn: "",
    examplePt: "",
    distractorsEn: [],
    distractorsPt: [],
    crosswordClue: "",
  };
}

const content = (words: GameWord[], over: Partial<GameContent> = {}): GameContent => ({
  mode: "stage",
  stageId: "s",
  words,
  sentences: [],
  crossword: null,
  minItems: 4,
  maxItems: 10,
  ...over,
});

/** Conta ocorrências de `term` em todas as linhas retas (8 sentidos). */
function countOccurrences(grid: readonly string[], term: string): number {
  let n = 0;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
    [0, -1],
    [-1, 0],
    [-1, -1],
    [-1, 1],
  ];
  for (const [dr, dc] of dirs) {
    for (let r = 0; r < WS_SIZE; r += 1) {
      for (let c = 0; c < WS_SIZE; c += 1) {
        let ok = true;
        for (let i = 0; i < term.length && ok; i += 1) {
          ok = grid[r + dr! * i]?.[c + dc! * i] === term[i];
        }
        if (ok) n += 1;
      }
    }
  }
  // palíndromos aparecem 2× (ida e volta) na mesma posição
  return term === term.split("").reverse().join("") ? n / 2 : n;
}

function assertValidGrid(data: WordSearchData) {
  expect(data.grid).toHaveLength(WS_SIZE);
  for (const row of data.grid) expect(row).toMatch(/^[A-Z]{7}$/);
  for (const w of data.words) {
    expect(w.cells.map((c) => letterAt(data, c)).join("")).toBe(w.answer);
    expect(countOccurrences(data.grid, w.answer)).toBe(1);
    const [a, b] = [w.cells[0]!, w.cells[1]!];
    const step = [b.row - a.row, b.col - a.col].join(",");
    expect(["0,1", "1,0", "1,1"]).toContain(step); // sem palavras de trás para frente
  }
  for (const term of WS_BLOCKED_TERMS) expect(countOccurrences(data.grid, term)).toBe(0);
}

describe("word-search › buildRound (3 etapas reais)", () => {
  for (const key of FIXTURE_STAGE_KEYS) {
    it(`builds valid, deterministic 7×7 grids for ${key}`, () => {
      const c = stageFixture(key, "word-search");
      for (const seed of [0, 1, 7, 42, 1234, 0xffffffff]) {
        const r = buildWordSearchRound(c, seed)!;
        expect(r.items.length).toBeGreaterThanOrEqual(c.minItems);
        expect(r.items.length).toBeLessThanOrEqual(6);
        expect(new Set(r.items.map((i) => i.id)).size).toBe(r.items.length);
        for (const w of r.data.words) expect(isWordSearchWord(w.en)).toBe(true);
        assertValidGrid(r.data);
        expect(buildWordSearchRound(c, seed)).toEqual(r);
      }
    });
  }

  it("uses only A–Z words with 3–7 letters", () => {
    expect(isWordSearchWord("traffic light")).toBe(false);
    expect(isWordSearchWord("improve")).toBe(true);
    expect(isWordSearchWord("tomorrow")).toBe(false);
    expect(isWordSearchWord("go")).toBe(false);
  });

  it("returns null with fewer than 4 apt words and respects maxItems", () => {
    expect(buildWordSearchRound(content(["cat", "dog", "sun"].map((e) => word(e))), 1)).toBeNull();
    const ws = ["cat", "dog", "sun", "map", "pen", "cup", "box"].map((e) => word(e));
    expect(buildWordSearchRound(content(ws, { maxItems: 5 }), 1)?.items).toHaveLength(5);
    expect(buildWordSearchRound(content(ws, { maxItems: 3 }), 1)).toBeNull();
  });

  it("never keeps a word contained in another (nor reversed)", () => {
    const ws = ["cat", "catch", "tac", "dog", "sun", "map", "pen"].map((e) => word(e));
    for (let seed = 0; seed < 20; seed += 1) {
      const answers = buildWordSearchRound(content(ws), seed)!.data.words.map((w) => w.answer);
      const conflicts = ["CAT", "CATCH", "TAC"].filter((a) => answers.includes(a));
      expect(conflicts.length).toBeLessThanOrEqual(1);
    }
  });

  it("drops a word after 3 failed attempts and gives up below 4", () => {
    // "akrla" contém um termo bloqueado: nunca encaixa. Se for a 6ª da ordem sorteada, a partida sai com 5;
    // se estiver entre as 4 primeiras, não há rodada.
    const ws = ["akrla", "dog", "sun", "map", "pen", "cup"].map((e) => word(e));
    const sizes = new Set<number | null>();
    for (let seed = 0; seed < 60; seed += 1) {
      const r = buildWordSearchRound(content(ws), seed);
      sizes.add(r ? r.items.length : null);
      if (r) expect(r.data.words.map((w) => w.en)).not.toContain("akrla");
    }
    expect(sizes).toContain(5);
    expect(sizes).toContain(null);
  });

  it("generateGrid fails when the words cannot fit", () => {
    // 8 palavras de 7 letras, cada uma de uma letra só: qualquer linha cruza qualquer coluna/diagonal,
    // então no máximo 7 cabem (todas na mesma orientação).
    const sevens = "ABCDEFGH".split("").map((l) => l.repeat(7));
    expect(generateGrid(sevens, 3)).toBeNull();
    expect(generateGrid(sevens.slice(0, 2), 3)).not.toBeNull();
  });
});

describe("word-search › seleção", () => {
  const data = buildWordSearchRound(stageFixture("l1-s01", "word-search"), 42)!.data;
  const none = data.words.map(() => false);

  it("finds a word selected from start to end or end to start", () => {
    const w = data.words[0]!;
    const first = w.cells[0]!;
    const last = w.cells[w.cells.length - 1]!;
    expect(evaluateSelection(data, none, first, last)).toMatchObject({ kind: "found", index: 0 });
    expect(evaluateSelection(data, none, last, first)).toMatchObject({ kind: "found", index: 0 });
    const found = none.map((_, i) => i === 0);
    expect(evaluateSelection(data, found, first, last)).toMatchObject({ kind: "already-found" });
  });

  it("ignores non-straight and short selections, flags straight 3+ non-words", () => {
    expect(evaluateSelection(data, none, { row: 0, col: 0 }, { row: 1, col: 2 })).toEqual({
      kind: "not-straight",
    });
    expect(evaluateSelection(data, none, { row: 0, col: 0 }, { row: 0, col: 1 }).kind).toBe(
      "too-short",
    );
    // uma linha de 7 nunca é exatamente uma palavra de ≤ 7 a menos que a palavra tenha 7 letras
    const anti = evaluateSelection(data, none, { row: 6, col: 0 }, { row: 0, col: 6 });
    expect(["invalid", "found"]).toContain(anti.kind);
    const isWordCells = (k: string) =>
      data.words.some((w) => w.cells.map((c) => `${c.row},${c.col}`).join("|") === k);
    const candidate = [
      { row: 0, col: 0 },
      { row: 0, col: 2 },
    ];
    const k = lineBetween(candidate[0]!, candidate[1]!)!
      .map((c) => `${c.row},${c.col}`)
      .join("|");
    const r = evaluateSelection(data, none, candidate[0]!, candidate[1]!);
    expect(r.kind).toBe(isWordCells(k) ? "found" : "invalid");
  });

  it("lineBetween covers the 4 orientations and a single cell", () => {
    expect(lineBetween({ row: 2, col: 2 }, { row: 2, col: 2 })).toEqual([{ row: 2, col: 2 }]);
    expect(lineBetween({ row: 3, col: 3 }, { row: 1, col: 1 })).toEqual([
      { row: 3, col: 3 },
      { row: 2, col: 2 },
      { row: 1, col: 1 },
    ]);
    expect(lineBetween({ row: 0, col: 4 }, { row: 2, col: 2 })).toHaveLength(3);
    expect(lineBetween({ row: 0, col: 0 }, { row: 2, col: 3 })).toBeNull();
  });

  it("hint picks the first word not found and not yet hinted", () => {
    const n = data.words.length;
    expect(nextHintIndex(data, none, none)).toBe(0);
    const found = data.words.map((_, i) => i === 0);
    const hinted = data.words.map((_, i) => i === 1);
    expect(nextHintIndex(data, found, hinted)).toBe(2);
    expect(nextHintIndex(data, Array(n).fill(true), none)).toBeNull();
    expect(letterAt(data, { row: 9, col: 9 })).toBe("");
  });
});
