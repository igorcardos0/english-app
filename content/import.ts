// node content/import.ts [--final | --draft] [--dry-run] [--check] [--out <caminho>] [--dir <levels>] [--review <coherence.json>]
//                        [--no-db (só com --check ou --draft)]
// Lê e valida o pacote (mesmo motor e modo do validate.ts), calcula os layouts das cruzadas e gera supabase/seed/content.sql
// (docs/dados/conteudo.md §6). Mesmo pacote → mesmo arquivo, byte a byte.
//   --dry-run  o SQL termina em rollback (sem --out, vai para a saída padrão; o arquivo versionado não é tocado)
//   --check    regenera em memória e sai 1 se o arquivo (--out ou o padrão) estiver ausente/desatualizado
// Exit: 0 ok · 1 pacote com ERRO / arquivo desatualizado · 2 falha de execução. Logs vão para stderr.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_SEED_PATH, displayPath } from "./lib/package.ts";
import { consoleSummary } from "./lib/report.ts";
import { COMMON_ARGS, ExecutionError, commonOptions, runCli, runValidation } from "./lib/run.ts";
import { generateImportSql } from "./lib/sql.ts";

runCli(() => {
  const started = Date.now();
  const { values } = parseArgs({
    options: {
      ...COMMON_ARGS,
      "dry-run": { type: "boolean" },
      check: { type: "boolean" },
      out: { type: "string" },
    },
    strict: true,
  });
  const opts = commonOptions(values);
  const check = values.check === true;
  const dryRun = values["dry-run"] === true;
  if (opts.noDb && !check && opts.mode !== "draft") {
    throw new ExecutionError(
      "--no-db só é aceito com --check ou --draft (o import final exige V15/V20 executadas)",
    );
  }
  if (check && dryRun) throw new ExecutionError("use --check ou --dry-run, não os dois");

  const { result } = runValidation(opts);
  const log = (msg: string): void => {
    process.stderr.write(`${msg}\n`);
  };
  const blocking = result.status === "fail" || (result.status === "incomplete" && !opts.noDb);
  if (blocking || result.schemaVersion === null) {
    log(consoleSummary(result, 30));
    log("import recusado: o pacote precisa estar verde no validador (node content/validate.ts).");
    return 1;
  }
  if (result.notExecuted.length > 0)
    log(`aviso: regras não executadas (--no-db): ${result.notExecuted.join(", ")}`);

  const sql = generateImportSql(
    {
      packageSha256: result.packageSha256,
      schemaVersion: result.schemaVersion,
      mode: opts.mode,
      levels: result.levels.map((l) => l.data),
      layouts: result.layouts,
    },
    { dryRun },
  );
  const outPath =
    typeof values.out === "string" ? resolve(values.out) : dryRun ? null : DEFAULT_SEED_PATH;
  const t = result.totals;
  const summary = `package_sha256=${result.packageSha256} schema_version=${result.schemaVersion} mode=${opts.mode} níveis=${t.levels} etapas=${t.stages} palavras=${t.words} frases=${t.sentences} cruzadas=${[...result.layouts.values()].reduce((n, l) => n + (l?.entries.length ?? 0), 0)} entries`;

  if (check) {
    const target = outPath ?? DEFAULT_SEED_PATH;
    const current = existsSync(target) ? readFileSync(target, "utf8") : null;
    if (current !== sql) {
      log(
        `${displayPath(target)} ${current === null ? "ausente" : "DESATUALIZADO"}: rode node content/import.ts${opts.mode === "draft" ? " --draft" : ""}`,
      );
      return 1;
    }
    log(`${displayPath(target)} atualizado (${summary})`);
    return 0;
  }
  if (outPath === null) {
    process.stdout.write(sql);
  } else {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, sql, "utf8");
  }
  log(
    `${outPath === null ? "SQL (stdout)" : displayPath(outPath)}${dryRun ? " [dry-run: rollback]" : ""}: ${summary} duração=${Date.now() - started}ms`,
  );
  return 0;
});
