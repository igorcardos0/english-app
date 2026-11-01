// Motor de validação do pacote (regras V01–V21 de docs/dados/conteudo.md §8). Puro: o acesso ao banco entra por parâmetro
// (game_types e um verificador de palavrões em lote), para testar sem banco e usar o mesmo código no validate.ts e no import.ts.

import { generateCrossword, validateLayout } from "./crossword.ts";
import type { CrosswordLayout } from "./crossword.ts";
import type { CompatRow, EntryRow } from "./db.ts";
import { itemHash, packageSha256 } from "./hash.ts";
import type { LoadedFile } from "./package.ts";
import {
  compatibility,
  containsWholeWordNorm,
  countWholeWord,
  cpLength,
  isGridWord,
  norm,
  stageAptitude,
} from "./rules.ts";
import type { AptCounts } from "./rules.ts";
import { compileSchema, findingPointer } from "./schema.ts";
import { checkTwemoji } from "./twemoji.ts";
import type {
  Cefr,
  CoherenceEntry,
  Finding,
  GameTypeRow,
  LevelFile,
  Mode,
  Severity,
} from "./types.ts";

export const SUPPORTED_SCHEMA_MAJOR = 1;
export const FINAL_LEVELS = 5;
export const FINAL_STAGES_PER_LEVEL = 12;
export const PKG_MARKER = "$bitenglish_pkg$";
const CEFR_ORDER: readonly Cefr[] = ["A1", "A2", "B1", "B2"];
const RECOMMENDED_CEFR: Readonly<Record<number, Cefr>> = {
  1: "A1",
  2: "A1",
  3: "A2",
  4: "A2",
  5: "B1",
};

export interface StageCoverage {
  level: string;
  stage: string;
  title: string;
  words: number;
  sentences: number;
  emoji: number;
  apt: AptCounts;
  crossword_words: number;
  /** null quando os limites de game_types não foram lidos (--no-db). */
  compatible_games: string[] | null;
  incompatible_games: string[] | null;
}

export interface ValidLevel {
  file: LoadedFile;
  data: LevelFile;
}

export interface ValidateInput {
  mode: Mode;
  schema: unknown;
  files: readonly LoadedFile[];
  /** Conteúdo de coherence.json; undefined = arquivo ausente. */
  coherence: unknown;
  coherenceDisplay: string;
  /** null = --no-db (V15/V20 não executadas). */
  gameTypes: readonly GameTypeRow[] | null;
  profanity: ((texts: readonly string[]) => Set<number>) | null;
  twemojiDir?: string | undefined;
}

export interface ValidationResult {
  mode: Mode;
  schemaVersion: string | null;
  packageSha256: string;
  status: "pass" | "fail" | "incomplete";
  totals: {
    levels: number;
    stages: number;
    words: number;
    sentences: number;
    errors: number;
    warnings: number;
  };
  findings: Finding[];
  notExecuted: string[];
  coverage: StageCoverage[];
  /** Arquivos que passaram no schema, em ordem de level.position. */
  levels: ValidLevel[];
  /** Layout das cruzadas por stage.key (null = sem layout com >= 5 palavras). */
  layouts: Map<string, CrosswordLayout | null>;
}

class Collector {
  readonly findings: Finding[] = [];
  add(
    rule: string,
    severity: Severity,
    file: string | null,
    pointer: string | null,
    key: string | null,
    message: string,
  ): void {
    this.findings.push({ rule, severity, file, pointer, key, message });
  }
  error(
    rule: string,
    file: string | null,
    pointer: string | null,
    key: string | null,
    message: string,
  ): void {
    this.add(rule, "error", file, pointer, key, message);
  }
  warn(
    rule: string,
    file: string | null,
    pointer: string | null,
    key: string | null,
    message: string,
  ): void {
    this.add(rule, "warning", file, pointer, key, message);
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const pad2 = (n: number): string => String(n).padStart(2, "0");

interface TextRef {
  file: string;
  pointer: string;
  key: string | null;
  text: string;
}

/** Textos livres do arquivo (V15): títulos, descrição, en/pt, exemplos, distratores, pistas e frases. */
function freeTexts(v: ValidLevel): TextRef[] {
  const out: TextRef[] = [];
  const f = v.file.display;
  const lv = v.data.level;
  out.push({ file: f, pointer: "/level/title", key: lv.code, text: lv.title });
  if (lv.description !== null)
    out.push({ file: f, pointer: "/level/description", key: lv.code, text: lv.description });
  v.data.stages.forEach((s, si) => {
    out.push({ file: f, pointer: `/stages/${si}/title`, key: s.key, text: s.title });
    s.words.forEach((w, wi) => {
      const p = `/stages/${si}/words/${wi}`;
      for (const field of ["en", "pt", "example_en", "example_pt", "crossword_clue"] as const) {
        out.push({ file: f, pointer: `${p}/${field}`, key: w.key, text: w[field] });
      }
      w.distractors_en.forEach((d, i) =>
        out.push({ file: f, pointer: `${p}/distractors_en/${i}`, key: w.key, text: d }),
      );
      w.distractors_pt.forEach((d, i) =>
        out.push({ file: f, pointer: `${p}/distractors_pt/${i}`, key: w.key, text: d }),
      );
    });
    s.sentences.forEach((x, xi) => {
      out.push({ file: f, pointer: `/stages/${si}/sentences/${xi}/en`, key: x.key, text: x.en });
      out.push({ file: f, pointer: `/stages/${si}/sentences/${xi}/pt`, key: x.key, text: x.pt });
    });
  });
  return out;
}

/** Todas as strings do arquivo, com JSON Pointer (V17). */
function allStrings(
  value: unknown,
  pointer: string,
  out: Array<{ pointer: string; text: string }>,
): void {
  if (typeof value === "string") out.push({ pointer, text: value });
  else if (Array.isArray(value)) value.forEach((v, i) => allStrings(v, `${pointer}/${i}`, out));
  else if (isRecord(value))
    for (const [k, v] of Object.entries(value)) allStrings(v, `${pointer}/${k}`, out);
}

const HYGIENE: ReadonlyArray<[RegExp, string]> = [
  [/https?:\/\//i, "URL"],
  [/www\./i, "URL (www.)"],
  [/@/, "e-mail ou @"],
  [/\d(?:[ -]?\d){7,}/, "sequência de 8 ou mais dígitos"],
  [/[\p{Cc}\p{Cf}]/u, "caractere de controle/formatação"],
];

function hygieneProblems(text: string): string[] {
  const out = HYGIENE.filter(([re]) => re.test(text)).map(([, what]) => what);
  if (text.includes(PKG_MARKER)) out.push(`marcador ${PKG_MARKER}`);
  return out;
}

function parseCoherence(raw: unknown, display: string, c: Collector): Map<string, CoherenceEntry> {
  const map = new Map<string, CoherenceEntry>();
  if (raw === undefined) return map;
  if (!isRecord(raw)) {
    c.error("V16", display, "", null, "coherence.json deve ser um objeto { id: veredicto }");
    return map;
  }
  for (const [id, entry] of Object.entries(raw)) {
    const ok =
      /^[ws]:[a-z0-9-]+$/.test(id) &&
      isRecord(entry) &&
      typeof entry.hash === "string" &&
      /^[0-9a-f]{64}$/.test(entry.hash) &&
      (entry.verdict === "ok" || entry.verdict === "duvidoso" || entry.verdict === "incoerente") &&
      typeof entry.reason === "string" &&
      typeof entry.cefr_estimate === "string" &&
      (CEFR_ORDER as readonly string[]).includes(entry.cefr_estimate) &&
      Object.keys(entry).every((k) => ["hash", "verdict", "reason", "cefr_estimate"].includes(k));
    if (!ok) {
      c.error(
        "V16",
        display,
        `/${id.replace(/~/g, "~0").replace(/\//g, "~1")}`,
        id,
        "entrada inválida (esperado {hash, verdict, reason, cefr_estimate})",
      );
      continue;
    }
    map.set(id, entry as unknown as CoherenceEntry);
  }
  return map;
}

export function validatePackage(input: ValidateInput): ValidationResult {
  const c = new Collector();
  const notExecuted: string[] = [];
  const { mode } = input;
  const validator = compileSchema(input.schema); // SchemaCompileError = falha de execução (exit 2)

  if (input.files.length === 0) {
    c.error("V03", null, null, null, "pacote vazio: nenhum arquivo levels/*.json");
  }

  // ---------- V01 (JSON + schema) e V02 ----------
  const parsed = input.files.filter((f) => f.parseError === null);
  for (const f of input.files) {
    if (f.parseError !== null)
      c.error("V01", f.display, "", null, `JSON inválido: ${f.parseError}`);
  }
  const versions = new Map<string, string[]>();
  for (const f of parsed) {
    const sv = isRecord(f.data) ? f.data.schema_version : undefined;
    if (typeof sv === "string") versions.set(sv, [...(versions.get(sv) ?? []), f.display]);
  }
  if (versions.size > 1) {
    c.error(
      "V02",
      null,
      "/schema_version",
      null,
      `arquivos com schema_version diferentes: ${[...versions].map(([v, fs]) => `${v} (${fs.join(", ")})`).join("; ")}`,
    );
  }
  for (const [v, fs] of versions) {
    const major = Number(v.split(".")[0]);
    if (!/^\d+\.\d+\.\d+$/.test(v) || major !== SUPPORTED_SCHEMA_MAJOR) {
      for (const f of fs)
        c.error(
          "V02",
          f,
          "/schema_version",
          null,
          `SCHEMA_VERSION_UNSUPPORTED: ${v} (o importador conhece só a major ${SUPPORTED_SCHEMA_MAJOR})`,
        );
    }
  }

  const valid: ValidLevel[] = [];
  for (const f of parsed) {
    const errors = validator.validate(f.data);
    for (const e of errors)
      c.error("V01", f.display, findingPointer(e), null, `${e.keyword}: ${e.message}`);
    if (errors.length === 0) valid.push({ file: f, data: f.data as LevelFile });
  }
  const excluded = parsed.length - valid.length + (input.files.length - parsed.length);
  if (excluded > 0) {
    c.warn(
      "V01",
      null,
      null,
      null,
      `${excluded} arquivo(s) fora das regras seguintes por falharem no schema`,
    );
  }
  valid.sort(
    (a, b) => a.data.level.position - b.data.level.position || (a.file.name < b.file.name ? -1 : 1),
  );

  // ---------- V03 / V04 ----------
  const seenCode = new Map<string, string>();
  const seenPos = new Map<number, string>();
  for (const v of valid) {
    const { level } = v.data;
    const f = v.file.display;
    if (level.code !== `L${level.position}`)
      c.error(
        "V03",
        f,
        "/level/code",
        level.code,
        `code deve ser "L${level.position}" (L + position)`,
      );
    if (v.file.name !== `l${level.position}.json`)
      c.error(
        "V03",
        f,
        "/level/position",
        level.code,
        `arquivo deve se chamar l${level.position}.json`,
      );
    const dupCode = seenCode.get(level.code);
    if (dupCode)
      c.error("V03", f, "/level/code", level.code, `code repetido (também em ${dupCode})`);
    seenCode.set(level.code, f);
    const dupPos = seenPos.get(level.position);
    if (dupPos)
      c.error("V03", f, "/level/position", level.code, `position repetida (também em ${dupPos})`);
    seenPos.set(level.position, f);
  }
  const positions = [...seenPos.keys()].sort((a, b) => a - b);
  const contiguous = positions.every((p, i) => p === i + 1);
  if (mode === "final") {
    const want = Array.from({ length: FINAL_LEVELS }, (_, i) => i + 1);
    if (positions.join(",") !== want.join(",") || valid.length !== input.files.length) {
      c.error(
        "V03",
        null,
        null,
        null,
        `--final exige os níveis 1..${FINAL_LEVELS} contíguos e válidos (encontrados: ${positions.join(", ") || "nenhum"})`,
      );
    }
  } else if (!contiguous) {
    c.warn(
      "V03",
      null,
      null,
      null,
      `níveis não contíguos a partir de 1 (${positions.join(", ")}); aceito só em --draft`,
    );
  }
  let prev: { pos: number; cefr: Cefr; file: string } | null = null;
  for (const v of valid) {
    const { level } = v.data;
    if (prev && CEFR_ORDER.indexOf(level.cefr) < CEFR_ORDER.indexOf(prev.cefr)) {
      c.error(
        "V04",
        v.file.display,
        "/level/cefr",
        level.code,
        `cefr ${level.cefr} menor que o do nível ${prev.pos} (${prev.cefr})`,
      );
    }
    const rec = RECOMMENDED_CEFR[level.position];
    if (rec && rec !== level.cefr)
      c.warn(
        "V04",
        v.file.display,
        "/level/cefr",
        level.code,
        `mapa recomendado: L${level.position} = ${rec}`,
      );
    prev = { pos: level.position, cefr: level.cefr, file: v.file.display };
  }

  // ---------- V05..V12, V14, V17 (por item) ----------
  const wordSeen = new Map<string, string>();
  const enPosSeen = new Map<string, string>();
  const enSeen = new Map<string, { pos: string; where: string }>();
  const sentenceSeen = new Map<string, string>();
  for (const v of valid) {
    const f = v.file.display;
    const { level, stages } = v.data;
    const stagePositions = new Set<number>();
    stages.forEach((s, si) => {
      const sp = `/stages/${si}`;
      const wantKey = `l${level.position}-s${pad2(s.position)}`;
      if (s.key !== wantKey)
        c.error(
          "V05",
          f,
          `${sp}/key`,
          s.key,
          `key deve ser "${wantKey}" (l<nível>-s<posição com 2 dígitos>)`,
        );
      if (stagePositions.has(s.position))
        c.error("V05", f, `${sp}/position`, s.key, `position ${s.position} repetida no nível`);
      stagePositions.add(s.position);

      const enByKey = new Map(s.words.map((w) => [w.key, w.en]));
      s.words.forEach((w, wi) => {
        const wp = `${sp}/words/${wi}`;
        const where = `${s.key}${wp.slice(sp.length)}`;
        const dupWord = wordSeen.get(w.key);
        if (dupWord)
          c.error("V06", f, `${wp}/key`, w.key, `key repetida no pacote (também em ${dupWord})`);
        else wordSeen.set(w.key, `${f}#${where}`);

        const n = norm(w.en);
        const enPos = `${n}|${w.part_of_speech}`;
        const dupEnPos = enPosSeen.get(enPos);
        if (dupEnPos)
          c.error(
            "V07",
            f,
            `${wp}/en`,
            w.key,
            `(en, part_of_speech) = ("${w.en}", ${w.part_of_speech}) repetido (também em ${dupEnPos})`,
          );
        else enPosSeen.set(enPos, w.key);
        const other = enSeen.get(n);
        if (other && other.pos !== w.part_of_speech) {
          c.warn(
            "V07",
            f,
            `${wp}/en`,
            w.key,
            `homógrafo: "${w.en}" também é ${other.pos} em ${other.where}`,
          );
        } else if (!other) enSeen.set(n, { pos: w.part_of_speech, where: w.key });

        // V09
        const checkDistractors = (
          field: "distractors_en" | "distractors_pt",
          answer: string,
        ): void => {
          const list = w[field];
          const seen = new Set<string>();
          list.forEach((d, di) => {
            const nd = norm(d);
            if (nd === norm(answer))
              c.error(
                "V09",
                f,
                `${wp}/${field}/${di}`,
                w.key,
                `distrator igual à resposta: "${d}"`,
              );
            if (seen.has(nd))
              c.error(
                "V09",
                f,
                `${wp}/${field}/${di}`,
                w.key,
                `distrator repetido (sem maiúsculas/acentos): "${d}"`,
              );
            seen.add(nd);
          });
        };
        checkDistractors("distractors_en", w.en);
        checkDistractors("distractors_pt", w.pt);

        // V10
        if (containsWholeWordNorm(w.crossword_clue, w.en))
          c.error("V10", f, `${wp}/crossword_clue`, w.key, `pista contém a resposta "${w.en}"`);
        if (containsWholeWordNorm(w.crossword_clue, w.pt))
          c.error("V10", f, `${wp}/crossword_clue`, w.key, `pista contém a tradução "${w.pt}"`);

        // V12
        const occurrences = countWholeWord(w.example_en, w.en);
        const exLen = cpLength(w.example_en);
        if (occurrences !== 1 || exLen > 80) {
          const why =
            occurrences !== 1
              ? `"${w.en}" aparece ${occurrences}x como palavra inteira`
              : `${exLen} caracteres (> 80)`;
          c.warn("V12", f, `${wp}/example_en`, w.key, `não apta a fill_blank: ${why}`);
        }

        // V14
        if (w.emoji !== null) {
          const r = checkTwemoji(w.emoji, input.twemojiDir);
          if (!r.ok) c.error("V14", f, `${wp}/emoji`, w.key, r.problem ?? "emoji inválido");
        }
      });

      const sentPositions = new Set<number>();
      s.sentences.forEach((x, xi) => {
        const xp = `${sp}/sentences/${xi}`;
        const wantX = `${s.key}-x${x.position}`;
        if (x.key !== wantX)
          c.error(
            "V08",
            f,
            `${xp}/key`,
            x.key,
            `key deve ser "${wantX}" (<stage.key>-x<position>)`,
          );
        const dupX = sentenceSeen.get(x.key);
        if (dupX)
          c.error("V08", f, `${xp}/key`, x.key, `key repetida no pacote (também em ${dupX})`);
        else sentenceSeen.set(x.key, f);
        if (sentPositions.has(x.position))
          c.error("V08", f, `${xp}/position`, x.key, `position ${x.position} repetida na etapa`);
        sentPositions.add(x.position);
        // V11
        if (x.target_word_key !== null) {
          const en = enByKey.get(x.target_word_key);
          if (en === undefined) {
            c.error(
              "V11",
              f,
              `${xp}/target_word_key`,
              x.key,
              `"${x.target_word_key}" não é palavra da etapa ${s.key}`,
            );
          } else if (countWholeWord(x.en, en) < 1) {
            c.error(
              "V11",
              f,
              `${xp}/target_word_key`,
              x.key,
              `a frase não contém "${en}" como palavra inteira`,
            );
          }
        }
      });
    });
    // V05: contiguidade e 12 etapas
    const sorted = [...stagePositions].sort((a, b) => a - b);
    if (!sorted.every((p, i) => p === i + 1)) {
      const msg = `posições de etapa não contíguas a partir de 1 (${sorted.join(", ")})`;
      if (mode === "final") c.error("V05", f, "/stages", level.code, msg);
      else c.warn("V05", f, "/stages", level.code, msg);
    }
    if (mode === "final" && stages.length !== FINAL_STAGES_PER_LEVEL) {
      c.error(
        "V05",
        f,
        "/stages",
        level.code,
        `--final exige ${FINAL_STAGES_PER_LEVEL} etapas (tem ${stages.length})`,
      );
    }
    // V17
    const strings: Array<{ pointer: string; text: string }> = [];
    allStrings(v.data, "", strings);
    for (const s of strings) {
      for (const what of hygieneProblems(s.text))
        c.error("V17", f, s.pointer, null, `texto com ${what}`);
    }
  }

  // ---------- V15 (palavrões, função do banco, 1 round-trip) ----------
  if (input.profanity === null) {
    notExecuted.push("V15");
  } else {
    const refs = valid.flatMap(freeTexts);
    const hits = input.profanity(refs.map((r) => r.text));
    refs.forEach((r, i) => {
      if (hits.has(i))
        c.error(
          "V15",
          r.file,
          r.pointer,
          r.key,
          `palavrão/termo bloqueado (public.contains_profanity): "${r.text}"`,
        );
    });
  }

  // ---------- V16 / V18 (2ª passada) ----------
  const coherence = parseCoherence(input.coherence, input.coherenceDisplay, c);
  const packageIds = new Set<string>();
  const cefrRank = (x: Cefr): number => CEFR_ORDER.indexOf(x);
  for (const v of valid) {
    const f = v.file.display;
    v.data.stages.forEach((s, si) => {
      const items: Array<{
        id: string;
        pointer: string;
        item: unknown;
        key: string;
        isWord: boolean;
      }> = [
        ...s.words.map((w, wi) => ({
          id: `w:${w.key}`,
          pointer: `/stages/${si}/words/${wi}`,
          item: w as unknown,
          key: w.key,
          isWord: true,
        })),
        ...s.sentences.map((x, xi) => ({
          id: `s:${x.key}`,
          pointer: `/stages/${si}/sentences/${xi}`,
          item: x as unknown,
          key: x.key,
          isWord: false,
        })),
      ];
      for (const it of items) {
        packageIds.add(it.id);
        const entry = coherence.get(it.id);
        if (!entry || entry.hash !== itemHash(it.item)) {
          const msg = entry
            ? "veredicto desatualizado (o item mudou depois da revisão)"
            : "sem veredicto da 2ª passada";
          if (mode === "final") c.error("V16", f, it.pointer, it.key, msg);
          else c.warn("V16", f, it.pointer, it.key, msg);
          continue;
        }
        if (entry.verdict === "incoerente")
          c.error("V16", f, it.pointer, it.key, `incoerente: ${entry.reason}`);
        else if (entry.verdict === "duvidoso")
          c.warn("V16", f, it.pointer, it.key, `duvidoso: ${entry.reason}`);
        if (it.isWord && cefrRank(entry.cefr_estimate) > cefrRank(v.data.level.cefr)) {
          c.warn(
            "V18",
            f,
            it.pointer,
            it.key,
            `CEFR estimado ${entry.cefr_estimate} acima do nível (${v.data.level.cefr})`,
          );
        }
      }
    });
  }
  for (const id of coherence.keys()) {
    if (!packageIds.has(id))
      c.warn(
        "V16",
        input.coherenceDisplay,
        `/${id}`,
        id,
        "id fora do pacote (rode node content/review.ts prune)",
      );
  }

  // ---------- V13, V19, V20 (cobertura por etapa) ----------
  if (input.gameTypes === null) notExecuted.push("V20");
  const layouts = new Map<string, CrosswordLayout | null>();
  const coverage: StageCoverage[] = [];
  for (const v of valid) {
    const f = v.file.display;
    v.data.stages.forEach((s, si) => {
      const sp = `/stages/${si}`;
      const inputs = s.words.map((w) => ({ key: w.key, en: w.en }));
      const layout = generateCrossword(inputs);
      layouts.set(s.key, layout);
      if (layout === null) {
        c.error(
          "V19",
          f,
          sp,
          s.key,
          `sem layout de cruzadas com >= 5 palavras (${inputs.filter((w) => isGridWord(w.en)).length} candidatas LETRAS 3..7)`,
        );
      } else {
        const problems = validateLayout(layout, inputs);
        if (problems.length > 0)
          c.error("V19", f, sp, s.key, `layout inválido: ${problems.join("; ")}`);
      }
      const apt = stageAptitude(s.words, s.sentences, layout?.entries.length ?? 0);
      const emoji = s.words.filter((w) => w.emoji !== null).length;
      if (apt.word_search < 6)
        c.error(
          "V13",
          f,
          sp,
          s.key,
          `${apt.word_search} palavras aptas a word_search/crossword (LETRAS 3..7); mínimo 6`,
        );
      if (emoji < 4) c.error("V13", f, sp, s.key, `${emoji} palavras com emoji; mínimo 4`);
      if (apt.sentence_order < 3)
        c.warn(
          "V13",
          f,
          sp,
          s.key,
          `${apt.sentence_order} frases aptas a sentence_order; recomendado >= 3`,
        );
      if (apt.fill_blank < 6)
        c.warn(
          "V13",
          f,
          sp,
          s.key,
          `${apt.fill_blank} palavras aptas a fill_blank; recomendado >= 6`,
        );

      let compatible: string[] | null = null;
      let incompatible: string[] | null = null;
      if (input.gameTypes !== null) {
        const comp = compatibility(apt, input.gameTypes);
        compatible = comp.compatible;
        incompatible = comp.incompatible;
        if (comp.compatible.length < 3) {
          c.error(
            "V20",
            f,
            sp,
            s.key,
            `compatível com ${comp.compatible.length} jogo(s); mínimo 3`,
          );
        }
        if (comp.incompatible.length > 0) {
          const minApt = new Map(input.gameTypes.map((g) => [g.code, g.min_apt]));
          const detail = comp.incompatible
            .map((g) => `${g} ${(apt as Record<string, number>)[g]}/${minApt.get(g)}`)
            .join(", ");
          c.warn(
            "V20",
            f,
            sp,
            s.key,
            `compatível com ${comp.compatible.length} de ${comp.compatible.length + comp.incompatible.length} jogos; fora: ${detail}`,
          );
        }
      }
      coverage.push({
        level: v.data.level.code,
        stage: s.key,
        title: s.title,
        words: s.words.length,
        sentences: s.sentences.length,
        emoji,
        apt,
        crossword_words: layout?.entries.length ?? 0,
        compatible_games: compatible,
        incompatible_games: incompatible,
      });
    });
  }

  // ordem estável: por arquivo (sem arquivo primeiro), depois pelo nº da regra, mantendo a ordem do documento
  const ruleNo = (r: string): number => Number(r.slice(1));
  const findings = c.findings
    .map((x, i) => ({ x, i }))
    .sort((a, b) => {
      const fa = a.x.file ?? "";
      const fb = b.x.file ?? "";
      if (fa !== fb) return fa < fb ? -1 : 1;
      return ruleNo(a.x.rule) - ruleNo(b.x.rule) || a.i - b.i;
    })
    .map(({ x }) => x);
  const errors = findings.filter((x) => x.severity === "error").length;
  const warnings = findings.length - errors;
  const firstVersion = versions.size === 1 ? ([...versions.keys()][0] ?? null) : null;
  return {
    mode,
    schemaVersion: firstVersion,
    packageSha256: packageSha256(parsed.map((p) => ({ name: p.name, data: p.data }))),
    status: errors > 0 ? "fail" : notExecuted.length > 0 ? "incomplete" : "pass",
    totals: {
      levels: valid.length,
      stages: valid.reduce((n, v) => n + v.data.stages.length, 0),
      words: valid.reduce((n, v) => n + v.data.stages.reduce((m, s) => m + s.words.length, 0), 0),
      sentences: valid.reduce(
        (n, v) => n + v.data.stages.reduce((m, s) => m + s.sentences.length, 0),
        0,
      ),
      errors,
      warnings,
    },
    findings,
    notExecuted,
    coverage,
    levels: valid,
    layouts,
  };
}

/**
 * V21 (--db-parity, depois do import): apt/compatible do TypeScript = public.stage_game_compat, e
 * public.stage_crossword_entries = layout gerado, para cada etapa do pacote.
 */
export function checkDbParity(
  result: ValidationResult,
  gameTypes: readonly GameTypeRow[],
  compatRows: readonly CompatRow[],
  entryRows: readonly EntryRow[],
): Finding[] {
  const out: Finding[] = [];
  const add = (stage: string, message: string): void => {
    out.push({ rule: "V21", severity: "error", file: null, pointer: null, key: stage, message });
  };
  const active = gameTypes.filter((g) => g.active);
  const compatByStage = new Map<string, Map<string, CompatRow>>();
  for (const r of compatRows) {
    const m = compatByStage.get(r.stage_key) ?? new Map<string, CompatRow>();
    m.set(r.game_type, r);
    compatByStage.set(r.stage_key, m);
  }
  const entriesByStage = new Map<string, EntryRow[]>();
  for (const e of entryRows)
    entriesByStage.set(e.stage_key, [...(entriesByStage.get(e.stage_key) ?? []), e]);

  for (const cov of result.coverage) {
    const rows = compatByStage.get(cov.stage);
    if (!rows) {
      add(cov.stage, "etapa ausente em stage_game_compat (rode o import antes do --db-parity)");
      continue;
    }
    const tsCompat = new Set(compatibility(cov.apt, gameTypes).compatible);
    for (const g of active) {
      const row = rows.get(g.code);
      const tsApt = (cov.apt as Record<string, number>)[g.code];
      if (!row) add(cov.stage, `${g.code}: linha ausente em stage_game_compat`);
      else {
        if (row.apt !== tsApt) add(cov.stage, `${g.code}: apt TS ${tsApt} != SQL ${row.apt}`);
        if (row.compatible !== tsCompat.has(g.code))
          add(
            cov.stage,
            `${g.code}: compatible TS ${tsCompat.has(g.code)} != SQL ${row.compatible}`,
          );
        if (row.min_apt !== g.min_apt)
          add(cov.stage, `${g.code}: min_apt ${row.min_apt} != game_types ${g.min_apt}`);
      }
    }
    for (const code of rows.keys()) {
      if (!active.some((g) => g.code === code))
        add(cov.stage, `${code}: jogo inesperado em stage_game_compat`);
    }
    const layout = result.layouts.get(cov.stage) ?? null;
    const want = (layout?.entries ?? [])
      .map((e) => `${e.word_key}|${e.number}|${e.direction}|${e.start_row}|${e.start_col}`)
      .sort();
    const got = (entriesByStage.get(cov.stage) ?? [])
      .map((e) => `${e.word_key}|${e.number}|${e.direction}|${e.start_row}|${e.start_col}`)
      .sort();
    if (want.join(",") !== got.join(",")) {
      add(
        cov.stage,
        `stage_crossword_entries != layout gerado (banco: [${got.join(", ")}]; gerado: [${want.join(", ")}])`,
      );
    }
  }
  return out;
}
