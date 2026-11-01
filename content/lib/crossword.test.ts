import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateCrossword, GRID_SIZE, renderLayout, validateLayout } from "./crossword.ts";
import type { CrosswordLayout } from "./crossword.ts";
import { exampleLevel } from "./test-fixtures.ts";

const ws = (list: string[]) => list.map((en) => ({ key: en.toLowerCase(), en }));

const SETS: string[][] = [
  ["apple", "bread", "water", "milk", "egg", "cheese", "coffee", "eat", "drink", "hungry"],
  ["cat", "dog", "horse", "cow", "bird", "fish", "duck", "sheep", "pig", "mouse"],
  ["career", "salary", "office", "manager", "meeting", "skill", "goal", "resume", "boss", "team"],
  ["rain", "snow", "sun", "wind", "cloud", "storm", "tree", "river", "sea", "stone"],
  ["red", "blue", "green", "black", "white", "pink", "brown", "gray", "orange", "purple"],
  ["ice cream", "T-shirt", "o'clock", "bed", "door", "desk", "lamp", "sofa", "rug", "oven"],
];

describe("crossword.ts — gerador", () => {
  it("determinístico: mesma entrada → mesmo layout, byte a byte", () => {
    for (const s of SETS) {
      const a = JSON.stringify(generateCrossword(ws(s)));
      const b = JSON.stringify(generateCrossword(ws(s)));
      assert.equal(a, b);
    }
  });

  it("todo layout gerado passa no validateLayout() e respeita 5..7 palavras em ≤ 7 × 7", () => {
    for (const s of SETS) {
      const l = generateCrossword(ws(s));
      if (l === null) continue;
      assert.deepEqual(validateLayout(l, ws(s)), [], renderLayout(l, ws(s)).join("\n"));
      assert.ok(l.entries.length >= 5 && l.entries.length <= 7);
      assert.ok(l.rows <= GRID_SIZE && l.cols <= GRID_SIZE);
    }
  });

  it("exemplo da §11 gera 7 palavras", () => {
    const s = exampleLevel().stages[0]!;
    const l = generateCrossword(s.words.map((w) => ({ key: w.key, en: w.en })));
    assert.ok(l);
    assert.equal(l.entries.length, 7);
  });

  it("maximiza o nº de palavras e desempata por área", () => {
    const l = generateCrossword(ws(SETS[0]!));
    assert.ok(l);
    assert.equal(l.entries.length, 7);
    assert.equal(l.rows * l.cols, 49);
  });

  it("ignora palavras que não são LETRAS 3..7 e devolve null sem 5 candidatas", () => {
    const l = generateCrossword(ws(SETS[5]!));
    if (l) for (const e of l.entries) assert.match(e.word_key, /^[a-z]{3,7}$/);
    assert.equal(
      generateCrossword(ws(["cat", "dog", "ice cream", "T-shirt", "ox", "elephants"])),
      null,
    );
    assert.equal(generateCrossword(ws(["xyz", "qqq", "jjj", "kkk", "www", "vvv"])), null); // sem letras em comum
  });

  it("numeração em ordem de leitura; across e down na mesma célula têm o mesmo número", () => {
    for (const s of SETS) {
      const l = generateCrossword(ws(s));
      if (!l) continue;
      const starts = [...new Set(l.entries.map((e) => e.start_row * 10 + e.start_col))].sort(
        (a, b) => a - b,
      );
      for (const e of l.entries)
        assert.equal(e.number, starts.indexOf(e.start_row * 10 + e.start_col) + 1);
    }
  });
});

describe("crossword.ts — validateLayout()", () => {
  const words = ws(["cat", "car", "tar", "art", "rat", "tea"]);
  // Layout válido montado à mão (5 palavras, 5 × 5):
  //   C A T . .     cat  across (0,0) n1   car down (0,0) n1
  //   A . E . .     tea  down   (0,2) n2
  //   R . A R T     art  across (2,2) n3
  //   . . . . A     tar  down   (2,4) n4
  //   . . . . R
  const good = (): CrosswordLayout => ({
    rows: 5,
    cols: 5,
    entries: [
      { word_key: "cat", number: 1, direction: "across", start_row: 0, start_col: 0 },
      { word_key: "car", number: 1, direction: "down", start_row: 0, start_col: 0 },
      { word_key: "tea", number: 2, direction: "down", start_row: 0, start_col: 2 },
      { word_key: "art", number: 3, direction: "across", start_row: 2, start_col: 2 },
      { word_key: "tar", number: 4, direction: "down", start_row: 2, start_col: 4 },
    ],
  });

  it("layout montado à mão é válido", () => {
    assert.deepEqual(validateLayout(good(), words), []);
  });

  it("letra diferente no cruzamento", () => {
    const l = good();
    // rat em (2,0): o T cai em (2,2), onde tea tem A
    l.entries[3] = { word_key: "rat", number: 3, direction: "across", start_row: 2, start_col: 0 };
    assert.ok(validateLayout(l, words).some((p) => p.includes("letra diferente")));
  });

  it("4 palavras = inválido", () => {
    const l = good();
    l.entries.pop();
    l.rows = 3;
    assert.ok(validateLayout(l, words).some((p) => p.includes("4 palavras")));
  });

  it("fora da grade 7 × 7", () => {
    const l = good();
    for (const e of l.entries) e.start_col += 4;
    l.cols += 4;
    assert.ok(validateLayout(l, words).some((p) => p.includes("fora da grade")));
  });

  it("palavra que não cruza nenhuma outra", () => {
    const l = good();
    l.entries[4] = { word_key: "rat", number: 4, direction: "across", start_row: 4, start_col: 0 };
    assert.ok(validateLayout(l, words).some((p) => p.includes("não cruza")));
  });

  it("palavras paralelas encostadas formando sequência que não é palavra", () => {
    const l = good();
    // rat across logo abaixo de cat, na linha 1: forma sequências verticais que não são palavras do layout
    l.entries.push({ word_key: "rat", number: 9, direction: "across", start_row: 1, start_col: 0 });
    assert.ok(
      validateLayout(l, words).some(
        (p) => p.includes("sequência") || p.includes("letra diferente"),
      ),
    );
  });

  it("célula logo depois da palavra ocupada (sequência maior que a palavra)", () => {
    const l = good();
    l.entries[1] = { word_key: "car", number: 1, direction: "down", start_row: 0, start_col: 0 };
    l.entries.push({ word_key: "rat", number: 5, direction: "across", start_row: 3, start_col: 0 });
    // rat em (3,0) fica logo abaixo do R de car: a coluna 0 vira C A R R (4 letras) ≠ car
    assert.ok(validateLayout(l, words).some((p) => p.includes("sequência")));
  });

  it("numeração fora da ordem de leitura", () => {
    const l = good();
    l.entries[2]!.number = 7;
    assert.ok(validateLayout(l, words).some((p) => p.includes("ordem de leitura")));
  });

  it("layout não normalizado no canto (0,0)", () => {
    const l = good();
    for (const e of l.entries) e.start_row += 1;
    l.rows += 1;
    assert.ok(validateLayout(l, words).some((p) => p.includes("normalizado")));
  });

  it("palavra com 8 letras ou fora da etapa", () => {
    const l = good();
    l.entries[0]!.word_key = "elephant";
    assert.ok(
      validateLayout(l, [...words, { key: "elephant", en: "elephant" }]).some((p) =>
        p.includes("3..7"),
      ),
    );
    assert.ok(validateLayout(good(), ws(["cat"])).some((p) => p.includes("fora da etapa")));
  });
});
