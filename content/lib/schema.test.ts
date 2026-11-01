import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compileSchema, findingPointer, SchemaCompileError } from "./schema.ts";
import { exampleLevel, schemaJson } from "./test-fixtures.ts";
import type { LevelFile } from "./types.ts";

const validator = compileSchema(schemaJson());

function errorsOf(mutate: (d: LevelFile) => unknown): Array<{ path: string; keyword: string }> {
  const d = exampleLevel();
  const r = mutate(d);
  return validator
    .validate(r === undefined ? d : r)
    .map((e) => ({ path: findingPointer(e), keyword: e.keyword }));
}

const w0 = (d: LevelFile) => d.stages[0]!.words[0]! as unknown as Record<string, unknown>;

describe("schema.ts — content/schema.json (casos da conteudo.md §12)", () => {
  it("exemplo da §11 é válido", () => {
    assert.deepEqual(
      errorsOf(() => undefined),
      [],
    );
  });

  const cases: Array<[string, (d: LevelFile) => unknown, string]> = [
    ["campo extra na palavra", (d) => void (w0(d).image_url = "x"), "additionalProperties"],
    ["2 distratores", (d) => void (w0(d).distractors_en = ["orange", "grape"]), "minItems"],
    ["emoji U+1F34E", (d) => void (w0(d).emoji = "U+1F34E"), "pattern"],
    ["emoji maiúsculo", (d) => void (w0(d).emoji = "1F34E"), "pattern"],
    ["part_of_speech desconhecido", (d) => void (w0(d).part_of_speech = "article"), "enum"],
    ["9 palavras", (d) => void d.stages[0]!.words.pop(), "minItems"],
    [
      "6 frases",
      (d) => void d.stages[0]!.sentences.push({ ...d.stages[0]!.sentences[0]! }),
      "maxItems",
    ],
    [
      "distratores repetidos",
      (d) => void (w0(d).distractors_pt = ["laranja", "laranja", "pera"]),
      "uniqueItems",
    ],
    ["CEFR C1", (d) => void ((d.level as unknown as Record<string, unknown>).cefr = "C1"), "enum"],
    ["chave de etapa l1-s1", (d) => void (d.stages[0]!.key = "l1-s1"), "pattern"],
    ["espaço no fim", (d) => void (w0(d).en = "apple "), "pattern"],
    ["apóstrofo tipográfico", (d) => void (w0(d).example_en = "It\u2019s sweet."), "pattern"],
    ["quebra de linha", (d) => void (w0(d).example_pt = "Esta maçã\né doce."), "pattern"],
    ["NBSP", (d) => void (w0(d).pt = "maçã\u00a0verde"), "pattern"],
    ["sem crossword_clue", (d) => void delete w0(d).crossword_clue, "required"],
    [
      "target_word_key não slug",
      (d) => void (d.stages[0]!.sentences[0]!.target_word_key = "Apple Pie"),
      "pattern",
    ],
    ["major 2.0.0", (d) => void (d.schema_version = "2.0.0"), "pattern"],
    [
      "campo extra na raiz",
      (d) => void ((d as unknown as Record<string, unknown>).generated_by = "ai"),
      "additionalProperties",
    ],
    ["pista curta", (d) => void (w0(d).crossword_clue = "Ok"), "minLength"],
    [
      "61 emojis em pt (pontos de código)",
      (d) => void (w0(d).pt = "\u{1F34E}".repeat(61)),
      "maxLength",
    ],
    ["position 0", (d) => void (d.level.position = 0), "minimum"],
    [
      "position string",
      (d) => void ((d.stages[0] as unknown as Record<string, unknown>).position = "1"),
      "type",
    ],
    [
      "description número",
      (d) => void ((d.level as unknown as Record<string, unknown>).description = 5),
      "anyOf",
    ],
    ["raiz array", () => [], "type"],
  ];
  for (const [name, mutate, keyword] of cases) {
    it(`rejeita: ${name} (${keyword})`, () => {
      const errs = errorsOf(mutate);
      assert.ok(errs.length > 0, "deveria ser inválido");
      assert.ok(
        errs.some((e) => e.keyword === keyword),
        `esperado ${keyword}, veio ${JSON.stringify(errs)}`,
      );
    });
  }

  it("60 emojis em pt cabem (contagem por ponto de código, não UTF-16)", () => {
    assert.deepEqual(
      errorsOf((d) => void (w0(d).pt = "\u{1F34E}".repeat(60))),
      [],
    );
  });

  it("required/additionalProperties apontam para o campo", () => {
    const errs = errorsOf((d) => void (w0(d).image_url = "x"));
    assert.deepEqual(errs, [
      { path: "/stages/0/words/0/image_url", keyword: "additionalProperties" },
    ]);
  });

  it("os 4 casos de validador da §12 passam no schema", () => {
    const mutations: Array<(d: LevelFile) => void> = [
      (d) => void (w0(d).distractors_en = ["apple", "grape", "pear"]),
      (d) => void (d.stages[0]!.sentences[0]!.target_word_key = "banana"),
      (d) => void (d.stages[0]!.words[1] = structuredClone(d.stages[0]!.words[0]!)),
      (d) => void (d.stages[0]!.sentences[1]!.position = 1),
    ];
    for (const m of mutations) assert.deepEqual(errorsOf(m), []);
  });
});

describe("schema.ts — modo strict na compilação", () => {
  const variant = (
    f: (s: Record<string, Record<string, Record<string, unknown>>>) => void,
  ): unknown => {
    const s = structuredClone(schemaJson()) as Record<
      string,
      Record<string, Record<string, unknown>>
    >;
    f(s);
    return s;
  };
  it("palavra-chave desconhecida = erro", () => {
    assert.throws(
      () => compileSchema(variant((s) => void (s.$defs!.slug!.patern = "x"))),
      SchemaCompileError,
    );
    assert.throws(
      () => compileSchema(variant((s) => void (s.$defs!.slug!.format = "email"))),
      /desconhecida "format"/,
    );
  });
  it("strictRequired", () => {
    assert.throws(
      () => compileSchema(variant((s) => void (s.$defs!.level!.required as string[]).push("foo"))),
      /strictRequired/,
    );
  });
  it("strictTypes", () => {
    assert.throws(
      () => compileSchema(variant((s) => void delete s.$defs!.pt_term!.type)),
      /strictTypes/,
    );
  });
  it("$ref inexistente", () => {
    assert.throws(
      () => compileSchema(variant((s) => void (s.properties!.level!.$ref = "#/$defs/nivel"))),
      /inexistente/,
    );
  });
  it("anotações são ignoradas", () => {
    const v = compileSchema({
      $schema: "x",
      $id: "y",
      title: "t",
      description: "d",
      examples: [1],
      type: "integer",
    });
    assert.deepEqual(v.validate(1), []);
    assert.equal(v.validate(1.5)[0]?.keyword, "type");
  });
});
