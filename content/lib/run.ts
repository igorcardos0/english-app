// Execução comum de validate.ts e import.ts: opções, leitura do pacote, banco local e validação.

import { resolve } from "node:path";
import { connectLocalDb, DbError, profanityHits, readGameTypes } from "./db.ts";
import type { Db } from "./db.ts";
import {
  DEFAULT_LEVELS_DIR,
  DEFAULT_REVIEW_PATH,
  DEFAULT_SCHEMA_PATH,
  displayPath,
  loadCoherence,
  loadLevelFiles,
  readJson,
} from "./package.ts";
import type { GameTypeRow, Mode } from "./types.ts";
import { validatePackage } from "./validator.ts";
import type { ValidationResult } from "./validator.ts";

/** Falha de execução (exit 2): banco indisponível, schema que não compila, arquivo ilegível. */
export class ExecutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExecutionError";
  }
}

export interface CommonOptions {
  mode: Mode;
  noDb: boolean;
  levelsDir: string;
  reviewPath: string;
  schemaPath: string;
}

export interface RunOutput {
  result: ValidationResult;
  db: Db | null;
  gameTypes: GameTypeRow[] | null;
}

export function commonOptions(values: Record<string, string | boolean | undefined>): CommonOptions {
  if (values.final && values.draft) throw new ExecutionError("use --final ou --draft, não os dois");
  return {
    mode: values.draft ? "draft" : "final",
    noDb: values["no-db"] === true,
    levelsDir: resolve(typeof values.dir === "string" ? values.dir : DEFAULT_LEVELS_DIR),
    reviewPath: resolve(typeof values.review === "string" ? values.review : DEFAULT_REVIEW_PATH),
    schemaPath: DEFAULT_SCHEMA_PATH,
  };
}

export const COMMON_ARGS = {
  final: { type: "boolean" },
  draft: { type: "boolean" },
  "no-db": { type: "boolean" },
  dir: { type: "string" },
  review: { type: "string" },
} as const;

export function runValidation(opts: CommonOptions): RunOutput {
  let schema: unknown;
  let coherence: unknown;
  try {
    schema = readJson(opts.schemaPath);
    coherence = loadCoherence(opts.reviewPath);
  } catch (err) {
    throw new ExecutionError(`leitura falhou: ${(err as Error).message}`);
  }
  const files = loadLevelFiles(opts.levelsDir);
  let db: Db | null = null;
  let gameTypes: GameTypeRow[] | null = null;
  if (!opts.noDb) {
    try {
      db = connectLocalDb();
      gameTypes = readGameTypes(db);
    } catch (err) {
      if (err instanceof DbError) {
        throw new ExecutionError(
          `${err.message}${err.sqlstate === null ? " (V15 exige o banco: lista de palavrões indisponível)" : ""}`,
        );
      }
      throw err;
    }
    if (gameTypes.length === 0)
      throw new ExecutionError("public.game_types vazia no banco local: rode pnpm db:reset");
  }
  const dbRef = db;
  const result = validatePackage({
    mode: opts.mode,
    schema,
    files,
    coherence,
    coherenceDisplay: displayPath(opts.reviewPath),
    gameTypes,
    profanity:
      dbRef === null
        ? null
        : (texts) => {
            try {
              return profanityHits(dbRef, texts);
            } catch (err) {
              throw new ExecutionError(
                `V15: lista de palavrões indisponível — ${(err as Error).message}`,
              );
            }
          },
    twemojiDir: process.env.TWEMOJI_DIR,
  });
  return { result, db, gameTypes };
}

/** Executa main() traduzindo exceções em código de saída (2 = falha de execução). */
export function runCli(main: () => number): void {
  try {
    process.exitCode = main();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    process.stderr.write(`falha de execução: ${msg}\n`);
    process.exitCode = 2;
  }
}
