// CLI da 2ª passada EN↔PT (V16, docs/dados/conteudo.md §8.3) — usada pelo lead.
//   node content/review.ts pending [--stage l1-s01]   itens sem veredicto válido para o hash atual (texto compacto por etapa)
//   node content/review.ts set <veredictos.json>      mescla { "<id>": {verdict, reason, cefr_estimate} } calculando o hash atual
//   node content/review.ts prune                       remove ids que saíram do pacote
// Opções: --dir <levels> (padrão content/levels) · --review <coherence.json> (padrão content/review/coherence.json)
// Ids: "w:<word.key>" e "s:<sentence.key>". Arquivo gravado ordenado por id (diff estável).
// Exit: 0 ok · 1 entrada recusada · 2 falha de execução.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { itemHash } from "./lib/hash.ts";
import {
  DEFAULT_LEVELS_DIR,
  DEFAULT_REVIEW_PATH,
  displayPath,
  loadCoherence,
  loadLevelFiles,
  readJson,
} from "./lib/package.ts";
import { ExecutionError, runCli } from "./lib/run.ts";
import { emojiChar } from "./lib/twemoji.ts";
import type { CoherenceEntry, LevelFile, Sentence, Stage, Word } from "./lib/types.ts";

const VERDICTS = ["ok", "duvidoso", "incoerente"] as const;
const CEFRS = ["A1", "A2", "B1", "B2"] as const;

interface Item {
  id: string;
  stage: Stage;
  level: string;
  word: Word | null;
  sentence: Sentence | null;
  hash: string;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function packageItems(dir: string): Item[] {
  const files = loadLevelFiles(dir);
  const items: Item[] = [];
  for (const f of files) {
    if (f.parseError !== null)
      throw new ExecutionError(`${f.display}: JSON inválido (${f.parseError})`);
    const data = f.data as LevelFile;
    if (!isRecord(data) || !isRecord(data.level) || !Array.isArray(data.stages)) {
      throw new ExecutionError(
        `${f.display}: estrutura inesperada (rode node content/validate.ts)`,
      );
    }
    for (const stage of data.stages) {
      for (const w of stage.words ?? []) {
        items.push({
          id: `w:${w.key}`,
          stage,
          level: data.level.code,
          word: w,
          sentence: null,
          hash: itemHash(w),
        });
      }
      for (const s of stage.sentences ?? []) {
        items.push({
          id: `s:${s.key}`,
          stage,
          level: data.level.code,
          word: null,
          sentence: s,
          hash: itemHash(s),
        });
      }
    }
  }
  return items;
}

function readReview(path: string): Record<string, CoherenceEntry> {
  const raw = loadCoherence(path);
  if (raw === undefined) return {};
  if (!isRecord(raw))
    throw new ExecutionError(`${displayPath(path)}: deve ser um objeto { id: veredicto }`);
  return raw as Record<string, CoherenceEntry>;
}

function writeReview(path: string, data: Record<string, CoherenceEntry>): void {
  const sorted = Object.fromEntries(
    Object.keys(data)
      .sort()
      .map((id) => {
        const e = data[id] as CoherenceEntry;
        return [
          id,
          { hash: e.hash, verdict: e.verdict, reason: e.reason, cefr_estimate: e.cefr_estimate },
        ];
      }),
  );
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(sorted, null, 2)}\n`, "utf8");
}

function isValidEntry(e: unknown, hash: string): boolean {
  return (
    isRecord(e) &&
    e.hash === hash &&
    (VERDICTS as readonly unknown[]).includes(e.verdict) &&
    typeof e.reason === "string" &&
    (CEFRS as readonly unknown[]).includes(e.cefr_estimate)
  );
}

function formatItem(it: Item): string {
  if (it.word) {
    const w = it.word;
    return [
      `${it.id} | ${w.en} → ${w.pt} | ${w.part_of_speech} | ${emojiChar(w.emoji)}`,
      `    ex: ${w.example_en} / ${w.example_pt}`,
      `    d_en: ${w.distractors_en.join(", ")} | d_pt: ${w.distractors_pt.join(", ")} | pista: ${w.crossword_clue}`,
    ].join("\n");
  }
  const s = it.sentence as Sentence;
  return `${it.id} | ${s.en} → ${s.pt} | alvo: ${s.target_word_key ?? "—"}`;
}

runCli(() => {
  const { values, positionals } = parseArgs({
    options: { stage: { type: "string" }, dir: { type: "string" }, review: { type: "string" } },
    allowPositionals: true,
    strict: true,
  });
  const [command, arg] = positionals;
  const dir = resolve(typeof values.dir === "string" ? values.dir : DEFAULT_LEVELS_DIR);
  const reviewPath = resolve(
    typeof values.review === "string" ? values.review : DEFAULT_REVIEW_PATH,
  );
  const items = packageItems(dir);
  const review = readReview(reviewPath);

  switch (command) {
    case "pending": {
      const pending = items.filter(
        (it) =>
          !isValidEntry(review[it.id], it.hash) && (!values.stage || it.stage.key === values.stage),
      );
      let currentStage = "";
      const out: string[] = [];
      for (const it of pending) {
        if (it.stage.key !== currentStage) {
          currentStage = it.stage.key;
          out.push(`## ${it.stage.key} (${it.level} · ${it.stage.title})`);
        }
        out.push(formatItem(it));
      }
      out.push(
        `${pending.length} item(ns) sem veredicto válido${values.stage ? ` em ${values.stage}` : ""} (de ${items.length}).`,
      );
      process.stdout.write(`${out.join("\n")}\n`);
      return 0;
    }
    case "set": {
      if (!arg) throw new ExecutionError("uso: node content/review.ts set <veredictos.json>");
      const input = readJson(resolve(arg));
      if (!isRecord(input))
        throw new ExecutionError(
          "o arquivo de veredictos deve ser um objeto { id: {verdict, reason, cefr_estimate} }",
        );
      const byId = new Map(items.map((it) => [it.id, it]));
      const problems: string[] = [];
      const next = { ...review };
      for (const [id, v] of Object.entries(input)) {
        const it = byId.get(id);
        if (!it) {
          problems.push(`${id}: id inexistente no pacote`);
          continue;
        }
        if (
          !isRecord(v) ||
          !(VERDICTS as readonly unknown[]).includes(v.verdict) ||
          typeof v.reason !== "string" ||
          !(CEFRS as readonly unknown[]).includes(v.cefr_estimate) ||
          !Object.keys(v).every((k) => ["verdict", "reason", "cefr_estimate"].includes(k))
        ) {
          problems.push(
            `${id}: esperado {verdict: ok|duvidoso|incoerente, reason: string, cefr_estimate: A1|A2|B1|B2}`,
          );
          continue;
        }
        next[id] = {
          hash: it.hash,
          verdict: v.verdict as CoherenceEntry["verdict"],
          reason: v.reason,
          cefr_estimate: v.cefr_estimate as CoherenceEntry["cefr_estimate"],
        };
      }
      if (problems.length > 0) {
        process.stderr.write(
          `nada gravado — ${problems.length} problema(s):\n  ${problems.join("\n  ")}\n`,
        );
        return 1;
      }
      writeReview(reviewPath, next);
      process.stdout.write(
        `${Object.keys(input).length} veredicto(s) gravado(s) em ${displayPath(reviewPath)}\n`,
      );
      return 0;
    }
    case "prune": {
      const ids = new Set(items.map((it) => it.id));
      const removed = Object.keys(review).filter((id) => !ids.has(id));
      const next = Object.fromEntries(Object.entries(review).filter(([id]) => ids.has(id)));
      if (removed.length > 0) writeReview(reviewPath, next);
      process.stdout.write(
        `${removed.length} id(s) removido(s)${removed.length ? `: ${removed.join(", ")}` : ""}\n`,
      );
      return 0;
    }
    default:
      throw new ExecutionError(
        "uso: node content/review.ts pending [--stage <key>] | set <arquivo.json> | prune",
      );
  }
});
