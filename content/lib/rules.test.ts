import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compatibility,
  containsWholeWordNorm,
  countWholeWord,
  cpLength,
  isSentenceApt,
  isWordApt,
  norm,
  sentenceBlocks,
  stageAptitude,
} from "./rules.ts";
import { exampleLevel, GAME_TYPES, word } from "./test-fixtures.ts";

const apt = (game: Parameters<typeof isWordApt>[0], over: Parameters<typeof word>[0]) =>
  isWordApt(game, word(over));
const letters = (n: number) => "abcdefghijklmnopqrstuvwxyz".slice(0, n);

describe("rules.ts — utilitários", () => {
  it("norm(): NFKD, sem acento, minúsculas, trim, espaços colapsados", () => {
    assert.equal(norm("  Maçã   VERDE "), "maca verde");
    assert.equal(norm("Feijão"), norm("feijao"));
    assert.equal(norm("ﬁm"), "fim"); // NFKD decompõe ligaduras
  });
  it("cpLength conta pontos de código", () => {
    assert.equal(cpLength("🍎a"), 2);
    assert.equal(cpLength("maçã"), 4);
  });
  it("countWholeWord: palavra inteira, sem maiúsculas, metacaracteres escapados", () => {
    assert.equal(countWholeWord("Run, run! RUN-run", "run"), 4);
    assert.equal(countWholeWord("She runs every day.", "run"), 0);
    assert.equal(countWholeWord("I like ice cream.", "ice cream"), 1);
    assert.equal(countWholeWord("It is six o'clock.", "o'clock"), 1);
    assert.equal(countWholeWord("Meet Mr. Tom.", "Mr."), 1);
    assert.equal(countWholeWord("MrX", "Mr."), 0); // "." não é curinga
    assert.equal(countWholeWord("A T-shirt and a t-shirt", "T-shirt"), 2);
  });
  it("containsWholeWordNorm (V10) compara com norm()", () => {
    assert.ok(containsWholeWordNorm("Uma MAÇÃ vermelha", "maçã"));
    assert.ok(!containsWholeWordNorm("A red apples tree", "apple"));
    assert.ok(containsWholeWordNorm("How you feel com fome", "com fome"));
  });
  it("sentenceBlocks tira UM . ? ! final", () => {
    assert.deepEqual(sentenceBlocks("Lunch is ready."), ["Lunch", "is", "ready"]);
    assert.deepEqual(sentenceBlocks("Really?!"), ["Really?"]);
    assert.deepEqual(sentenceBlocks("Hi there"), ["Hi", "there"]);
  });
});

describe("rules.ts — aptidão por jogo (fronteiras, iguais a stage_game_compat)", () => {
  it("memory: en e pt ≤ 12", () => {
    assert.ok(apt("memory", { en: letters(12), pt: "x".repeat(12) }));
    assert.ok(!apt("memory", { en: letters(13), pt: "x" }));
    assert.ok(!apt("memory", { en: "cat", pt: "x".repeat(13) }));
  });
  it("word_search: LETRAS 3..7", () => {
    assert.ok(apt("word_search", { en: letters(7) }));
    assert.ok(apt("word_search", { en: "cat" }));
    assert.ok(!apt("word_search", { en: letters(8) }));
    assert.ok(!apt("word_search", { en: "ox" }));
    assert.ok(!apt("word_search", { en: "ice cream" }));
    assert.ok(!apt("word_search", { en: "T-shirt" }));
  });
  it("hangman: LETRAS 3..10", () => {
    assert.ok(apt("hangman", { en: letters(10) }));
    assert.ok(!apt("hangman", { en: letters(11) }));
    assert.ok(!apt("hangman", { en: "o'clock" }));
  });
  it("scramble: LETRAS 3..8 e ≥ 2 letras distintas", () => {
    assert.ok(apt("scramble", { en: letters(8) }));
    assert.ok(!apt("scramble", { en: letters(9) }));
    assert.ok(!apt("scramble", { en: "aaa" }));
    assert.ok(!apt("scramble", { en: "Aaa" })); // distintas em minúsculas
    assert.ok(apt("scramble", { en: "aab" }));
  });
  it("quick_quiz e true_false: en e pt ≤ 24", () => {
    for (const g of ["quick_quiz", "true_false"] as const) {
      assert.ok(apt(g, { en: "a".repeat(24), pt: "b".repeat(24) }));
      assert.ok(!apt(g, { en: "a".repeat(25), pt: "b" }));
      assert.ok(!apt(g, { en: "a", pt: "b".repeat(25) }));
    }
  });
  it("fill_blank: exatamente 1 ocorrência e example_en ≤ 80", () => {
    assert.ok(apt("fill_blank", { en: "run", example_en: "I run." }));
    assert.ok(!apt("fill_blank", { en: "run", example_en: "She runs fast." })); // forma flexionada
    assert.ok(!apt("fill_blank", { en: "run", example_en: "Run, run!" })); // 2 ocorrências
    assert.ok(!apt("fill_blank", { en: "run", example_en: "Nothing here." })); // 0
    const pad = (n: number) => `I run ${"x".repeat(n - 7)}.`;
    assert.equal(cpLength(pad(80)), 80);
    assert.ok(apt("fill_blank", { en: "run", example_en: pad(80) }));
    assert.ok(!apt("fill_blank", { en: "run", example_en: pad(81) }));
  });
  it("picture_word: emoji não nulo e en ≤ 16", () => {
    assert.ok(apt("picture_word", { en: "a".repeat(16), emoji: "1f34e" }));
    assert.ok(!apt("picture_word", { en: "a".repeat(17), emoji: "1f34e" }));
    assert.ok(!apt("picture_word", { en: "apple", emoji: null }));
  });
  it("type_translation: en ≤ 20", () => {
    assert.ok(apt("type_translation", { en: "a".repeat(20) }));
    assert.ok(!apt("type_translation", { en: "a".repeat(21) }));
  });
  it("sentence_order: 3..8 blocos e en ≤ 60; pontuação final fora da contagem", () => {
    assert.ok(isSentenceApt({ en: "I eat rice." }));
    assert.ok(!isSentenceApt({ en: "Hello there." })); // 2 blocos
    assert.ok(isSentenceApt({ en: "a b c d e f g h." })); // 8
    assert.ok(!isSentenceApt({ en: "a b c d e f g h i." })); // 9
    const base = `${"x".repeat(25)} ${"y".repeat(25)} `; // 52 caracteres, 3 blocos no total
    const s61 = `${base}${"z".repeat(8)}.`;
    const s60 = `${base}${"z".repeat(7)}.`;
    assert.equal(cpLength(s61), 61);
    assert.equal(cpLength(s60), 60);
    assert.ok(!isSentenceApt({ en: s61 }));
    assert.ok(isSentenceApt({ en: s60 }));
  });
  it("match_pairs conta lower(pt) distintos entre en/pt ≤ 16", () => {
    const words = [
      word({ en: "cat", pt: "Gato" }),
      word({ en: "kitten", pt: "gato" }),
      word({ en: "dog", pt: "cão" }),
      word({ en: "a".repeat(17), pt: "longo" }),
    ];
    assert.equal(stageAptitude(words, [], 0).match_pairs, 2);
  });
});

describe("rules.ts — cobertura da etapa", () => {
  it("exemplo da §11 (com 7 palavras no layout das cruzadas)", () => {
    const s = exampleLevel().stages[0]!;
    const a = stageAptitude(s.words, s.sentences, 7);
    assert.deepEqual(a, {
      memory: 10,
      word_search: 10,
      hangman: 10,
      scramble: 10,
      match_pairs: 10,
      quick_quiz: 10,
      fill_blank: 10,
      picture_word: 8,
      crossword: 7,
      sentence_order: 5,
      true_false: 10,
      type_translation: 10,
    });
    assert.equal(compatibility(a, GAME_TYPES).compatible.length, 12);
  });
  it("compatible = apt ≥ min_apt; jogo inativo fica de fora", () => {
    const s = exampleLevel().stages[0]!;
    const a = { ...stageAptitude(s.words, s.sentences, 0) };
    const types = GAME_TYPES.map((g) => (g.code === "memory" ? { ...g, active: false } : g));
    const c = compatibility(a, types);
    assert.equal(c.compatible.length + c.incompatible.length, 11);
    assert.deepEqual(c.incompatible, ["crossword"]);
    assert.ok(compatibility({ ...a, crossword: 5 }, types).compatible.includes("crossword"));
    assert.ok(!compatibility({ ...a, crossword: 4 }, types).compatible.includes("crossword"));
  });
  it("jogo do banco sem regra conhecida é erro explícito", () => {
    const s = exampleLevel().stages[0]!;
    const a = stageAptitude(s.words, s.sentences, 0);
    assert.throws(
      () => compatibility(a, [...GAME_TYPES, { ...GAME_TYPES[0]!, code: "novo_jogo" }]),
      /sem regra/,
    );
  });
});
