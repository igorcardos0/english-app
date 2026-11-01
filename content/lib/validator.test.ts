import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CompatRow, EntryRow } from "./db.ts";
import { itemHash } from "./hash.ts";
import { asFile, exampleLevel, GAME_TYPES, schemaJson } from "./test-fixtures.ts";
import type { LevelFile, Mode } from "./types.ts";
import { checkDbParity, validatePackage } from "./validator.ts";
import type { ValidateInput } from "./validator.ts";

function run(level: unknown, over: Partial<ValidateInput> = {}, mode: Mode = "draft") {
  return validatePackage({
    mode,
    schema: schemaJson(),
    files: [asFile(level)],
    coherence: undefined,
    coherenceDisplay: "content/review/coherence.json",
    gameTypes: GAME_TYPES,
    profanity: () => new Set(),
    ...over,
  });
}

const rulesOf = (r: ReturnType<typeof run>, severity: "error" | "warning" = "error") =>
  [...new Set(r.findings.filter((f) => f.severity === severity).map((f) => f.rule))].sort();

function mutated(f: (d: LevelFile) => void): LevelFile {
  const d = exampleLevel();
  f(d);
  return d;
}

/** coherence.json com "ok" para todos os itens do arquivo. */
function allOk(level: LevelFile): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const s of level.stages) {
    for (const w of s.words)
      out[`w:${w.key}`] = { hash: itemHash(w), verdict: "ok", reason: "", cefr_estimate: "A1" };
    for (const x of s.sentences)
      out[`s:${x.key}`] = { hash: itemHash(x), verdict: "ok", reason: "", cefr_estimate: "A1" };
  }
  return out;
}

describe("validator.ts — exemplo da §11", () => {
  it("--draft sem veredictos: verde, V16 vira aviso; 12 jogos compatíveis; 7 palavras no layout", () => {
    const r = run(exampleLevel());
    assert.equal(r.status, "pass");
    assert.deepEqual(rulesOf(r), []);
    assert.deepEqual(rulesOf(r, "warning"), ["V16"]);
    assert.equal(r.coverage[0]?.crossword_words, 7);
    assert.equal(r.coverage[0]?.compatible_games?.length, 12);
  });
  it("--draft com todos os veredictos ok: zero achados", () => {
    const d = exampleLevel();
    const r = run(d, { coherence: allOk(d) });
    assert.equal(r.findings.length, 0);
  });
  it("--final com 1 nível e 1 etapa: V03 e V05 (e V16 sem veredicto vira erro)", () => {
    const r = run(exampleLevel(), {}, "final");
    assert.equal(r.status, "fail");
    assert.deepEqual(rulesOf(r), ["V03", "V05", "V16"]);
  });
  it("--no-db: V15/V20 não executadas, status nunca verde", () => {
    const r = run(exampleLevel(), { gameTypes: null, profanity: null });
    assert.equal(r.status, "incomplete");
    assert.deepEqual(r.notExecuted, ["V15", "V20"]);
    assert.equal(r.coverage[0]?.compatible_games, null);
  });
});

describe("validator.ts — casos de validador da §12", () => {
  it("distrator = resposta → V09", () => {
    const r = run(
      mutated((d) => void (d.stages[0]!.words[0]!.distractors_en = ["Apple", "grape", "pear"])),
    );
    assert.deepEqual(rulesOf(r), ["V09"]);
  });
  it("distratores iguais sem acento/maiúscula → V09", () => {
    const r = run(
      mutated((d) => void (d.stages[0]!.words[0]!.distractors_pt = ["laranja", "Laranjá", "pera"])),
    );
    assert.deepEqual(rulesOf(r), ["V09"]);
  });
  it("target_word_key de outra etapa → V11", () => {
    const r = run(mutated((d) => void (d.stages[0]!.sentences[0]!.target_word_key = "banana")));
    assert.deepEqual(rulesOf(r), ["V11"]);
  });
  it("target existe mas a frase não contém a palavra → V11", () => {
    const r = run(mutated((d) => void (d.stages[0]!.sentences[0]!.target_word_key = "bread")));
    assert.deepEqual(rulesOf(r), ["V11"]);
  });
  it("palavra duplicada → V06 e V07", () => {
    const r = run(
      mutated((d) => void (d.stages[0]!.words[1] = structuredClone(d.stages[0]!.words[0]!))),
    );
    assert.deepEqual(rulesOf(r), ["V06", "V07"]);
  });
  it("homógrafo (mesmo en, outra classe) → aviso V07", () => {
    const r = run(
      mutated((d) => {
        const w = d.stages[0]!.words[7]!; // eat (verb)
        d.stages[0]!.words[1] = { ...structuredClone(w), key: "eat-noun", part_of_speech: "noun" };
      }),
    );
    assert.ok(r.findings.some((f) => f.rule === "V07" && f.severity === "warning"));
  });
  it("posição de frase repetida → V08", () => {
    const r = run(mutated((d) => void (d.stages[0]!.sentences[1]!.position = 1)));
    assert.deepEqual(rulesOf(r), ["V08"]);
  });
});

describe("validator.ts — demais regras", () => {
  it("V03: code/arquivo; V04: cefr decrescente", () => {
    const l1 = exampleLevel();
    const l2 = mutated((d) => {
      d.level = { ...d.level, code: "L2", position: 2, cefr: "A1" };
      d.stages = d.stages.map((s) => ({
        ...s,
        key: "l2-s01",
        words: s.words.map((w) => ({ ...w, key: `${w.key}-b`, en: `${w.en}s` })),
        sentences: s.sentences.map((x) => ({
          ...x,
          key: x.key.replace("l1-", "l2-"),
          target_word_key: null,
        })),
      }));
    });
    l1.level.cefr = "A2";
    const r = validatePackage({
      mode: "draft",
      schema: schemaJson(),
      files: [asFile(l1), asFile(l2, "nivel2.json")],
      coherence: undefined,
      coherenceDisplay: "x",
      gameTypes: GAME_TYPES,
      profanity: () => new Set(),
    });
    const msgs = r.findings
      .filter((f) => f.severity === "error")
      .map((f) => `${f.rule} ${f.message}`);
    assert.ok(msgs.some((m) => m.startsWith("V03") && m.includes("l2.json")));
    assert.ok(msgs.some((m) => m.startsWith("V04")));
  });
  it("V02: schema_version diferentes", () => {
    const a = exampleLevel();
    const b = mutated((d) => {
      d.schema_version = "1.0.0";
      d.level = { ...d.level, code: "L2", position: 2 };
    });
    const r = validatePackage({
      mode: "draft",
      schema: schemaJson(),
      files: [asFile(a), asFile(b, "l2.json")],
      coherence: undefined,
      coherenceDisplay: "x",
      gameTypes: GAME_TYPES,
      profanity: () => new Set(),
    });
    assert.ok(r.findings.some((f) => f.rule === "V02" && f.severity === "error"));
  });
  it("V10: pista contém en ou pt", () => {
    const r = run(mutated((d) => void (d.stages[0]!.words[0]!.crossword_clue = "A red apple")));
    assert.deepEqual(rulesOf(r), ["V10"]);
  });
  it("V12: exemplo sem a palavra é só aviso", () => {
    const r = run(
      mutated((d) => void (d.stages[0]!.words[0]!.example_en = "These apples are sweet.")),
    );
    assert.deepEqual(rulesOf(r), []);
    assert.ok(r.findings.some((f) => f.rule === "V12"));
  });
  it("V13: menos de 4 emoji e menos de 6 aptas a word_search", () => {
    const r = run(
      mutated((d) => {
        d.stages[0]!.words.forEach((w, i) => {
          if (i < 5) w.emoji = null;
        });
      }),
    );
    assert.ok(r.findings.some((f) => f.rule === "V13" && f.message.includes("emoji")));
    const r2 = run(
      mutated((d) => {
        ["ice cream", "T-shirt", "hot dog", "pop-corn", "o'clock"].forEach((en, i) => {
          d.stages[0]!.words[i]!.en = en;
        });
      }),
    );
    assert.ok(r2.findings.some((f) => f.rule === "V13" && f.message.includes("word_search")));
  });
  it("V14: emoji inválido", () => {
    const r = run(mutated((d) => void (d.stages[0]!.words[0]!.emoji = "2764-fe0f")));
    assert.deepEqual(rulesOf(r), ["V14"]);
  });
  it("V15: usa o verificador do banco em UM lote e aponta o campo", () => {
    let calls = 0;
    const r = run(exampleLevel(), {
      profanity: (texts) => {
        calls++;
        return new Set(
          texts.map((t, i) => (t === "Esta maçã é doce." ? i : -1)).filter((i) => i >= 0),
        );
      },
    });
    assert.equal(calls, 1);
    const f = r.findings.find((x) => x.rule === "V15");
    assert.equal(f?.pointer, "/stages/0/words/0/example_pt");
  });
  it("V16: incoerente = erro, duvidoso = aviso, item alterado = sem veredicto, id órfão = aviso", () => {
    const d = exampleLevel();
    const c = allOk(d) as Record<string, Record<string, string>>;
    c["w:apple"]!.verdict = "incoerente";
    c["w:bread"]!.verdict = "duvidoso";
    c["s:l1-s01-x1"]!.hash = "0".repeat(64);
    c["w:fantasma"] = { hash: "0".repeat(64), verdict: "ok", reason: "", cefr_estimate: "A1" };
    c["w:water"]!.cefr_estimate = "B1"; // V18
    const r = run(d, { coherence: c });
    const v16 = r.findings.filter((f) => f.rule === "V16");
    assert.ok(v16.some((f) => f.key === "apple" && f.severity === "error"));
    assert.ok(v16.some((f) => f.key === "bread" && f.severity === "warning"));
    assert.ok(v16.some((f) => f.key === "l1-s01-x1" && f.message.includes("desatualizado")));
    assert.ok(v16.some((f) => f.key === "w:fantasma" && f.severity === "warning"));
    assert.ok(r.findings.some((f) => f.rule === "V18" && f.key === "water"));
  });
  it("V17: URL, @, 8 dígitos, marcador e controle", () => {
    for (const bad of [
      "Visit www.site.com now.",
      "Write to ana@mail.",
      "Call 9999-9999 now.",
      "x $bitenglish_pkg$ y",
    ]) {
      const r = run(mutated((d) => void (d.stages[0]!.words[0]!.example_en = bad)));
      assert.ok(
        r.findings.some((f) => f.rule === "V17"),
        bad,
      );
    }
    const r = run(mutated((d) => void (d.stages[0]!.title = "Comida\u200be bebida")));
    assert.ok(r.findings.some((f) => f.rule === "V17"));
    const ok = run(
      mutated((d) => void (d.stages[0]!.words[0]!.example_en = "I was born in 1990 at 7:30.")),
    );
    assert.ok(!ok.findings.some((f) => f.rule === "V17"));
  });
  it("V19: sem layout de cruzadas com 5 palavras", () => {
    const r = run(
      mutated((d) => {
        ["ice cream", "T-shirt", "hot dog", "pop-corn", "o'clock", "x-ray"].forEach((en, i) => {
          d.stages[0]!.words[i]!.en = en;
        });
      }),
    );
    assert.ok(r.findings.some((f) => f.rule === "V19"));
    assert.equal(r.coverage[0]?.apt.crossword, 0);
  });
  it("V20: compatível com < 3 jogos = erro; incompatível com algum = aviso", () => {
    const strict = GAME_TYPES.map((g) => ({
      ...g,
      min_apt: g.code === "memory" || g.code === "hangman" ? 1 : 30,
    }));
    const r = run(exampleLevel(), { gameTypes: strict });
    assert.ok(r.findings.some((f) => f.rule === "V20" && f.severity === "error"));
    const loose = GAME_TYPES.map((g) => (g.code === "picture_word" ? { ...g, min_apt: 9 } : g));
    const r2 = run(exampleLevel(), { gameTypes: loose });
    assert.ok(
      r2.findings.some(
        (f) =>
          f.rule === "V20" && f.severity === "warning" && f.message.includes("picture_word 8/9"),
      ),
    );
  });
  it("arquivo que falha no schema fica fora das regras seguintes", () => {
    const r = run(
      mutated(
        (d) => void ((d.stages[0]!.words[0] as unknown as Record<string, unknown>).image_url = "x"),
      ),
    );
    assert.deepEqual(rulesOf(r), ["V01"]);
    assert.equal(r.coverage.length, 0);
  });
  it("JSON inválido → V01", () => {
    const r = validatePackage({
      mode: "draft",
      schema: schemaJson(),
      files: [
        { name: "l1.json", display: "l1.json", data: undefined, parseError: "Unexpected token" },
      ],
      coherence: undefined,
      coherenceDisplay: "x",
      gameTypes: GAME_TYPES,
      profanity: () => new Set(),
    });
    assert.ok(r.findings.some((f) => f.rule === "V01" && f.message.includes("JSON inválido")));
  });
});

describe("validator.ts — V21 (paridade com o banco)", () => {
  const r = run(exampleLevel());
  const layout = r.layouts.get("l1-s01")!;
  const compat = (): CompatRow[] =>
    GAME_TYPES.map((g) => ({
      stage_key: "l1-s01",
      game_type: g.code,
      sort_order: g.sort_order,
      apt: (r.coverage[0]!.apt as Record<string, number>)[g.code]!,
      min_apt: g.min_apt,
      compatible: true,
    }));
  const entries = (): EntryRow[] => layout.entries.map((e) => ({ stage_key: "l1-s01", ...e }));

  it("igual = sem achados", () => {
    assert.deepEqual(checkDbParity(r, GAME_TYPES, compat(), entries()), []);
  });
  it("apt diferente, entry diferente e etapa ausente viram erro V21", () => {
    const c = compat();
    c[0]!.apt = 3;
    const e = entries();
    e[0]!.start_col += 1;
    const out = checkDbParity(r, GAME_TYPES, c, e);
    assert.ok(out.some((f) => f.message.includes("memory: apt")));
    assert.ok(out.some((f) => f.message.includes("stage_crossword_entries")));
    assert.ok(checkDbParity(r, GAME_TYPES, [], []).some((f) => f.message.includes("ausente")));
  });
});
