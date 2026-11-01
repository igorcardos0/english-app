// Relatórios do validador: content/reports/validation.json (formato §8.4) e content/reports/coverage.md (etapa × jogo).

import { GAME_CODES } from "./rules.ts";
import type { GameTypeRow } from "./types.ts";
import type { ValidationResult } from "./validator.ts";

export function validationJson(result: ValidationResult, generatedAt: string): string {
  const report = {
    schema_version: result.schemaVersion,
    package_sha256: result.packageSha256,
    mode: result.mode,
    generated_at: generatedAt,
    status: result.status,
    rules_not_executed: result.notExecuted,
    totals: result.totals,
    findings: result.findings,
    coverage: result.coverage.map((c) => ({
      level: c.level,
      stage: c.stage,
      words: c.words,
      sentences: c.sentences,
      emoji: c.emoji,
      apt: c.apt,
      crossword_words: c.crossword_words,
      compatible_games: c.compatible_games,
      incompatible_games: c.incompatible_games,
    })),
  };
  return `${JSON.stringify(report, null, 2)}\n`;
}

const SHORT: Readonly<Record<string, string>> = {
  memory: "mem",
  word_search: "caça",
  hangman: "forca",
  scramble: "emb",
  match_pairs: "pares",
  quick_quiz: "quiz",
  fill_blank: "compl",
  picture_word: "img",
  crossword: "cruz",
  sentence_order: "ordem",
  true_false: "v/f",
  type_translation: "digit",
};

export function coverageMarkdown(
  result: ValidationResult,
  gameTypes: readonly GameTypeRow[] | null,
): string {
  const games = gameTypes
    ? [...gameTypes]
        .filter((g) => g.active)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((g) => g.code)
    : [...GAME_CODES];
  const minApt = new Map((gameTypes ?? []).map((g) => [g.code, g.min_apt]));
  const lines: string[] = [];
  lines.push("# Cobertura do pacote — etapa × jogo");
  lines.push("");
  lines.push(
    "<!-- GERADO por node content/validate.ts; não editar à mão. Regras: docs/dados/conteudo.md §7. -->",
  );
  lines.push("");
  lines.push(
    `- Pacote: \`${result.packageSha256}\` · modo \`${result.mode}\` · status **${result.status}**`,
  );
  lines.push(
    `- ${result.totals.levels} níveis · ${result.totals.stages} etapas · ${result.totals.words} palavras · ${result.totals.sentences} frases`,
  );
  if (gameTypes === null) {
    lines.push(
      "- `--no-db`: limites `game_types.min_apt` não lidos; compatibilidade (✓/✗) não calculada.",
    );
  } else {
    lines.push(
      `- Célula = palavras/frases aptas; ✓ = apt ≥ \`min_apt\` (mín. para sortear: ${games.map((g) => `${SHORT[g] ?? g} ${minApt.get(g)}`).join(", ")}).`,
    );
  }
  lines.push(`- Legenda: ${games.map((g) => `${SHORT[g] ?? g} = \`${g}\``).join(" · ")}`);
  lines.push("");
  lines.push("## Por etapa");
  lines.push("");
  lines.push(`| Etapa | Tema | emoji | ${games.map((g) => SHORT[g] ?? g).join(" | ")} | compat. |`);
  lines.push(`|---|---|---:|${games.map(() => "---:").join("|")}|---:|`);
  for (const c of result.coverage) {
    const cells = games.map((g) => {
      const apt = (c.apt as Record<string, number>)[g] ?? 0;
      if (c.compatible_games === null) return String(apt);
      return `${apt} ${c.compatible_games.includes(g) ? "✓" : "✗"}`;
    });
    const compat =
      c.compatible_games === null ? "?" : `${c.compatible_games.length}/${games.length}`;
    lines.push(
      `| ${c.stage} | ${c.title.replace(/\|/g, "\\|")} | ${c.emoji} | ${cells.join(" | ")} | ${compat} |`,
    );
  }
  lines.push("");
  if (gameTypes !== null) {
    const levels = [...new Set(result.coverage.map((c) => c.level))];
    lines.push("## Etapas compatíveis por nível");
    lines.push("");
    lines.push(
      `| Nível | etapas | ${games.map((g) => SHORT[g] ?? g).join(" | ")} | etapas com os ${games.length} |`,
    );
    lines.push(`|---|---:|${games.map(() => "---:").join("|")}|---:|`);
    for (const lv of levels) {
      const rows = result.coverage.filter((c) => c.level === lv);
      const cells = games.map((g) =>
        String(rows.filter((c) => c.compatible_games?.includes(g)).length),
      );
      const full = rows.filter((c) => c.compatible_games?.length === games.length).length;
      lines.push(`| ${lv} | ${rows.length} | ${cells.join(" | ")} | ${full} |`);
    }
    lines.push("");
  }
  lines.push("## Total por jogo no pacote");
  lines.push("");
  lines.push("| Jogo | etapas compatíveis | itens aptos no pacote |");
  lines.push("|---|---:|---:|");
  for (const g of games) {
    const stages =
      gameTypes === null
        ? "?"
        : String(result.coverage.filter((c) => c.compatible_games?.includes(g)).length);
    const items = result.coverage.reduce(
      (n, c) => n + ((c.apt as Record<string, number>)[g] ?? 0),
      0,
    );
    lines.push(`| \`${g}\` | ${stages} / ${result.coverage.length} | ${items} |`);
  }
  lines.push("");
  return lines.join("\n");
}

export function consoleSummary(result: ValidationResult, maxFindings = 60): string {
  const lines: string[] = [];
  const t = result.totals;
  lines.push(
    `pacote ${result.packageSha256.slice(0, 12)}… · modo ${result.mode} · schema ${result.schemaVersion ?? "?"}`,
  );
  lines.push(
    `${t.levels} níveis · ${t.stages} etapas · ${t.words} palavras · ${t.sentences} frases`,
  );
  const byRule = new Map<string, { e: number; w: number }>();
  for (const f of result.findings) {
    const r = byRule.get(f.rule) ?? { e: 0, w: 0 };
    if (f.severity === "error") r.e++;
    else r.w++;
    byRule.set(f.rule, r);
  }
  const ordered = [...byRule].sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1)));
  if (ordered.length > 0)
    lines.push(`por regra: ${ordered.map(([r, n]) => `${r} ${n.e}E/${n.w}A`).join(" · ")}`);
  const shown = [
    ...result.findings.filter((f) => f.severity === "error"),
    ...result.findings.filter((f) => f.severity === "warning"),
  ];
  for (const f of shown.slice(0, maxFindings)) {
    const loc = [f.file, f.pointer].filter((x) => x !== null && x !== "").join("#");
    lines.push(
      `  ${f.severity === "error" ? "ERRO " : "AVISO"} ${f.rule} ${loc}${f.key ? ` [${f.key}]` : ""}: ${f.message}`,
    );
  }
  if (shown.length > maxFindings)
    lines.push(
      `  … mais ${shown.length - maxFindings} achado(s) no validation.json`,
    );
  if (result.notExecuted.length > 0)
    lines.push(
      `regras NÃO executadas (--no-db): ${result.notExecuted.join(", ")} — status nunca é verde`,
    );
  lines.push(
    `status: ${result.status.toUpperCase()} · ${t.errors} erro(s) · ${t.warnings} aviso(s)`,
  );
  return lines.join("\n");
}
