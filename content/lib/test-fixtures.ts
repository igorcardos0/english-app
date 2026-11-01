// Fixtures dos testes: o exemplo completo da §11 de docs/dados/conteudo.md (fonte única: o próprio contrato) e dados sintéticos.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { LoadedFile } from "./package.ts";
import { DEFAULT_SCHEMA_PATH, REPO_ROOT } from "./package.ts";
import type { GameTypeRow, LevelFile, Word } from "./types.ts";

export function exampleLevel(): LevelFile {
  const doc = readFileSync(join(REPO_ROOT, "docs", "dados", "conteudo.md"), "utf8").replace(
    /\r\n/g,
    "\n",
  );
  const section = doc.slice(doc.indexOf("## 11."), doc.indexOf("## 12."));
  const m = section.match(/```json\n([\s\S]*?)\n```/);
  if (!m?.[1]) throw new Error("exemplo da §11 não encontrado em docs/dados/conteudo.md");
  return JSON.parse(m[1]) as LevelFile;
}

export function schemaJson(): unknown {
  return JSON.parse(readFileSync(DEFAULT_SCHEMA_PATH, "utf8")) as unknown;
}

export function asFile(data: unknown, name = "l1.json"): LoadedFile {
  return { name, display: `content/levels/${name}`, data, parseError: null };
}

/** game_types como na migration 20261101120000_content_games.sql. */
export const GAME_TYPES: GameTypeRow[] = [
  ["memory", 6, 4, 10],
  ["word_search", 4, 4, 10],
  ["hangman", 4, 3, 10],
  ["scramble", 4, 4, 10],
  ["match_pairs", 5, 4, 20],
  ["quick_quiz", 4, 5, 20],
  ["fill_blank", 3, 3, 10],
  ["picture_word", 4, 4, 10],
  ["crossword", 5, 4, 10],
  ["sentence_order", 3, 3, 5],
  ["true_false", 4, 5, 15],
  ["type_translation", 4, 4, 10],
].map(([code, minApt, minItems, maxItems], i) => ({
  code: code as string,
  sort_order: i + 1,
  min_apt: minApt as number,
  min_items: minItems as number,
  max_items: maxItems as number,
  active: true,
}));

export function word(over: Partial<Word> & { en: string }): Word {
  return {
    key: over.en.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    pt: "x",
    part_of_speech: "noun",
    emoji: null,
    example_en: `A ${over.en} here.`,
    example_pt: "Um exemplo.",
    distractors_en: ["aaa", "bbb", "ccc"],
    distractors_pt: ["ddd", "eee", "fff"],
    crossword_clue: "A clue",
    ...over,
  };
}
