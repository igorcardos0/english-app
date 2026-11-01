// Acesso ao banco LOCAL via psql (child_process): SQL pelo stdin, saída JSON numa única linha.
// URL: env SUPABASE_DB_URL ou o padrão PÚBLICO do Supabase local (nunca uma URL de produção no código).
// Fallback: `docker exec -i supabase_db_english-app psql -U postgres -d postgres` quando o psql não está no PATH.
// Dados embutidos em dollar-quote com tag que não aparece no conteúdo. A URL nunca vai para log/mensagem de erro.

import { spawnSync } from "node:child_process";
import type { GameTypeRow } from "./types.ts";

export const DEFAULT_LOCAL_DB_URL = "postgresql://postgres:postgres@127.0.0.1:55322/postgres";
const DOCKER_CONTAINER = "supabase_db_english-app";
const TIMEOUT_MS = 120_000;

export class DbError extends Error {
  readonly sqlstate: string | null;
  constructor(message: string, sqlstate: string | null = null) {
    super(message);
    this.name = "DbError";
    this.sqlstate = sqlstate;
  }
}

export interface Db {
  /** Executa um SELECT que devolve UM valor json/jsonb e o devolve já parseado. */
  queryJson(sql: string): unknown;
}

/** Tag de dollar-quote que não ocorre em `content` (determinística). */
export function dollarTag(content: string, base = "bitenglish_q"): string {
  let tag = `$${base}$`;
  for (let i = 1; content.includes(tag); i++) tag = `$${base}${i}$`;
  return tag;
}

/** Literal SQL de um valor JSON (jsonb) em dollar-quote seguro. */
export function jsonLiteral(value: unknown): string {
  const text = JSON.stringify(value);
  const tag = dollarTag(text);
  return `${tag}${text}${tag}::jsonb`;
}

function redact(text: string): string {
  return text.replace(/postgres(?:ql)?:\/\/[^\s"']+/g, "postgresql://***");
}

export function connectLocalDb(env: NodeJS.ProcessEnv = process.env): Db {
  const url =
    env.SUPABASE_DB_URL && env.SUPABASE_DB_URL !== "" ? env.SUPABASE_DB_URL : DEFAULT_LOCAL_DB_URL;
  const childEnv = { ...env, PGCLIENTENCODING: "UTF8", PGCONNECT_TIMEOUT: "10" };
  const psqlArgs = ["-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1"];
  let useDocker = false;

  const run = (sql: string): string => {
    const input = `set statement_timeout = '60s';\n${sql}\n`;
    const exec = (cmd: string, args: string[]) =>
      spawnSync(cmd, args, {
        input,
        env: childEnv,
        encoding: "utf8",
        timeout: TIMEOUT_MS,
        maxBuffer: 64 * 1024 * 1024,
      });
    let res = useDocker ? null : exec("psql", [...psqlArgs, "-d", url]);
    if (res === null || (res.error && (res.error as NodeJS.ErrnoException).code === "ENOENT")) {
      useDocker = true;
      res = exec("docker", [
        "exec",
        "-i",
        DOCKER_CONTAINER,
        "psql",
        "-U",
        "postgres",
        "-d",
        "postgres",
        ...psqlArgs,
      ]);
      if (res.error && (res.error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new DbError("nem psql nem docker estão no PATH: banco local indisponível");
      }
    }
    if (res.error) throw new DbError(`falha ao executar psql: ${redact(res.error.message)}`);
    if (res.status !== 0) {
      const stderr = redact(res.stderr || "");
      const missingColumn = /column .*min_apt.* does not exist/i.test(stderr);
      if (missingColumn) {
        throw new DbError(
          "coluna game_types.min_apt ausente: rode pnpm db:reset (migration 20261101120000_content_games.sql)",
          "42703",
        );
      }
      const missingRel = stderr.match(
        /(relation|function) "?([\w.]+)(\([^)]*\))?"? does not exist/i,
      );
      if (missingRel) {
        throw new DbError(
          `objeto ${missingRel[2]} ausente no banco local: rode pnpm db:reset`,
          "42P01",
        );
      }
      if (
        /could not connect|connection refused|Connection refused|timeout expired|No such container|is not running/i.test(
          stderr,
        )
      ) {
        throw new DbError(
          `banco local indisponível (rode pnpm db:start): ${stderr.trim().split(/\r?\n/)[0] ?? ""}`,
        );
      }
      throw new DbError(`erro do psql: ${stderr.trim()}`);
    }
    return res.stdout;
  };

  return {
    queryJson(sql: string): unknown {
      const out = run(sql).trim();
      if (out === "") return null;
      try {
        return JSON.parse(out);
      } catch {
        throw new DbError(`saída do psql não é JSON: ${out.slice(0, 200)}`);
      }
    },
  };
}

function asArray(v: unknown, what: string): unknown[] {
  if (v === null) return [];
  if (!Array.isArray(v)) throw new DbError(`${what}: resposta inesperada do banco`);
  return v;
}

/** public.game_types: code, sort_order, min_items, max_items, min_apt, active. */
export function readGameTypes(db: Db): GameTypeRow[] {
  const rows = asArray(
    db.queryJson(
      `select json_agg(json_build_object('code', code, 'sort_order', sort_order, 'min_items', min_items, 'max_items', max_items,
         'min_apt', min_apt, 'active', active) order by sort_order) from public.game_types;`,
    ),
    "game_types",
  );
  return rows as GameTypeRow[];
}

/** public.contains_profanity em lote, UM round-trip: devolve os índices (base 0) dos textos com palavrão. */
export function profanityHits(db: Db, texts: readonly string[]): Set<number> {
  if (texts.length === 0) return new Set();
  const rows = asArray(
    db.queryJson(
      `select coalesce(json_agg(t.i - 1 order by t.i), '[]'::json)
         from jsonb_array_elements_text(${jsonLiteral(texts)}) with ordinality as t(txt, i)
        where public.contains_profanity(t.txt);`,
    ),
    "contains_profanity",
  );
  return new Set(rows as number[]);
}

export interface CompatRow {
  stage_key: string;
  game_type: string;
  sort_order: number;
  apt: number;
  min_apt: number;
  compatible: boolean;
}

/** public.stage_game_compat para as etapas (por key) — V21. */
export function readStageGameCompat(db: Db, stageKeys: readonly string[]): CompatRow[] {
  const rows = asArray(
    db.queryJson(
      `select coalesce(json_agg(json_build_object('stage_key', s.key, 'game_type', c.game_type, 'sort_order', c.sort_order,
                'apt', c.apt, 'min_apt', c.min_apt, 'compatible', c.compatible) order by s.key, c.sort_order), '[]'::json)
         from public.stage_game_compat(array(select id from public.stages
                where key in (select jsonb_array_elements_text(${jsonLiteral(stageKeys)})))) c
         join public.stages s on s.id = c.stage_id;`,
    ),
    "stage_game_compat",
  );
  return rows as CompatRow[];
}

export interface EntryRow {
  stage_key: string;
  word_key: string;
  number: number;
  direction: "across" | "down";
  start_row: number;
  start_col: number;
}

/** public.stage_crossword_entries das etapas (por key) — V21. */
export function readCrosswordEntries(db: Db, stageKeys: readonly string[]): EntryRow[] {
  const rows = asArray(
    db.queryJson(
      `select coalesce(json_agg(json_build_object('stage_key', s.key, 'word_key', w.key, 'number', e.number,
                'direction', e.direction, 'start_row', e.start_row, 'start_col', e.start_col)
                order by s.key, e.number, e.direction), '[]'::json)
         from public.stage_crossword_entries e
         join public.stages s on s.id = e.stage_id
         join public.words w on w.id = e.word_id
        where s.key in (select jsonb_array_elements_text(${jsonLiteral(stageKeys)}));`,
    ),
    "stage_crossword_entries",
  );
  return rows as EntryRow[];
}
