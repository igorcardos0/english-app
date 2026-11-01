import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sha256Hex } from "./hash.ts";
import { generateImportSql, importDocument, PKG_TAG } from "./sql.ts";
import { asFile, exampleLevel, GAME_TYPES, schemaJson } from "./test-fixtures.ts";
import { validatePackage } from "./validator.ts";

function pkg() {
  const r = validatePackage({
    mode: "draft",
    schema: schemaJson(),
    files: [asFile(exampleLevel())],
    coherence: undefined,
    coherenceDisplay: "x",
    gameTypes: GAME_TYPES,
    profanity: () => new Set(),
  });
  return {
    packageSha256: r.packageSha256,
    schemaVersion: r.schemaVersion ?? "",
    mode: "draft" as const,
    levels: r.levels.map((l) => l.data),
    layouts: r.layouts,
  };
}

describe("sql.ts — supabase/seed/content.sql", () => {
  it("determinístico: 2 gerações → mesmo SHA-256", () => {
    assert.equal(
      sha256Hex(generateImportSql(pkg(), { dryRun: false })),
      sha256Hex(generateImportSql(pkg(), { dryRun: false })),
    );
  });
  it("uma transação, timeouts, advisory lock, literal jsonb único, commit / rollback", () => {
    const sql = generateImportSql(pkg(), { dryRun: false });
    assert.match(sql, /^-- =+\n-- supabase\/seed\/content\.sql — GERADO/);
    assert.match(sql, /package_sha256=[0-9a-f]{64} schema_version=1\.1\.0 mode=draft/);
    assert.match(sql, /crossword_generator=1\.0\.0/);
    assert.equal(sql.match(/^begin;$/gm)?.length, 1);
    assert.match(sql, /set local lock_timeout = '5s';/);
    assert.match(sql, /set local statement_timeout = '120s';/);
    assert.match(sql, /pg_advisory_xact_lock\(hashtext\('bitenglish\.content_import'\)\)/);
    assert.equal(sql.split(PKG_TAG).length, 3);
    assert.match(sql, /is distinct from/);
    assert.match(sql, /delete from public\.stage_crossword_entries/);
    assert.ok(sql.trimEnd().endsWith("commit;"));
    assert.ok(
      generateImportSql(pkg(), { dryRun: true })
        .trimEnd()
        .endsWith("rollback;   -- --dry-run: nada foi gravado"),
    );
  });
  it("documento embutido: níveis + 7 entries das cruzadas do exemplo", () => {
    const doc = JSON.parse(importDocument(pkg())) as {
      levels: unknown[];
      crossword: Array<{ stage_key: string }>;
    };
    assert.equal(doc.levels.length, 1);
    assert.equal(doc.crossword.length, 7);
    assert.ok(doc.crossword.every((c) => c.stage_key === "l1-s01"));
  });
  it("recusa conteúdo com o marcador do dollar-quote", () => {
    const p = pkg();
    const levels = structuredClone(p.levels);
    levels[0]!.stages[0]!.title = `x ${PKG_TAG}`;
    assert.throws(() => importDocument({ ...p, levels }), /marcador/);
  });
  it("recusa etapa sem layout", () => {
    const p = pkg();
    assert.throws(() => importDocument({ ...p, layouts: new Map() }), /sem layout/);
  });
});
