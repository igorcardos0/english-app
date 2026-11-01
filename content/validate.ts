// node content/validate.ts [--final | --draft] [--no-db] [--db-parity] [--dir <levels>] [--review <coherence.json>]
//                          [--reports <dir>]
// Regras V01–V21 de docs/dados/conteudo.md §8. Saída: resumo no console, content/reports/validation.json e coverage.md.
// Exit: 0 verde · 1 há ERRO (ou regra não executada com --no-db) · 2 falha de execução (ex.: banco local indisponível).

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readCrosswordEntries, readStageGameCompat } from "./lib/db.ts";
import { DEFAULT_REPORTS_DIR, displayPath } from "./lib/package.ts";
import { consoleSummary, coverageMarkdown, validationJson } from "./lib/report.ts";
import { COMMON_ARGS, ExecutionError, commonOptions, runCli, runValidation } from "./lib/run.ts";
import { checkDbParity } from "./lib/validator.ts";

runCli(() => {
  const { values } = parseArgs({
    options: { ...COMMON_ARGS, "db-parity": { type: "boolean" }, reports: { type: "string" } },
    strict: true,
  });
  const opts = commonOptions(values);
  if (values["db-parity"] && opts.noDb)
    throw new ExecutionError("--db-parity exige o banco (não use com --no-db)");
  const { result, db, gameTypes } = runValidation(opts);

  if (values["db-parity"] && db !== null && gameTypes !== null) {
    const stageKeys = result.coverage.map((c) => c.stage);
    let parity;
    try {
      parity = checkDbParity(
        result,
        gameTypes,
        readStageGameCompat(db, stageKeys),
        readCrosswordEntries(db, stageKeys),
      );
    } catch (err) {
      throw new ExecutionError(`V21: ${(err as Error).message}`);
    }
    result.findings.push(...parity);
    result.totals.errors += parity.length;
    if (parity.length > 0) result.status = "fail";
  }

  const reportsDir = resolve(
    typeof values.reports === "string" ? values.reports : DEFAULT_REPORTS_DIR,
  );
  mkdirSync(reportsDir, { recursive: true });
  writeFileSync(
    join(reportsDir, "validation.json"),
    validationJson(result, new Date().toISOString()),
    "utf8",
  );
  writeFileSync(join(reportsDir, "coverage.md"), coverageMarkdown(result, gameTypes), "utf8");

  process.stdout.write(`${consoleSummary(result)}\n`);
  process.stdout.write(
    `relatórios: ${displayPath(join(reportsDir, "validation.json"))}, ${displayPath(join(reportsDir, "coverage.md"))}\n`,
  );
  return result.status === "pass" ? 0 : 1;
});
