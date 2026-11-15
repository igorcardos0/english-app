/**
 * Lighthouse CI local (O4-QA-01.3) — entrada de `pnpm test:lh` (= `node tests/lighthouse/run.ts`).
 *
 * Mede, no perfil mobile padrão do Lighthouse (throttling simulado), a landing, `/inicio`, um jogo e `/ranking` contra o
 * build de produção já rodando em http://localhost:3100, com as asserções de `lighthouserc.json` (RNF-01, RNF-02).
 *
 * Passos: confere o servidor → cria um aluno novo no Supabase local (+ onboarding e partidas pela API, como em
 * tests/e2e/study.spec.ts) → login pela tela /entrar no Chromium do Playwright para obter os cookies da sessão →
 * `lhci collect` (landing anônima; páginas do app com o cabeçalho Cookie) → remove o Cookie dos LHRs salvos →
 * `lhci assert` → `lhci upload` (target filesystem, nada sai da máquina) → tabela de medianas → sai com o código do assert.
 *
 * Variáveis opcionais: LH_BASE_URL (só host local; padrão http://localhost:3100), LH_GAME (slug do jogo; padrão
 * crossword), LH_SEED_GAMES (partidas semeadas, 0–3; padrão 2), LH_THROTTLING=devtools (só diagnóstico: throttling
 * aplicado em vez do simulado). As chaves do Supabase vêm do .env.local e nunca são impressas; o cookie da sessão também não.
 */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import { chromium } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// ───────────────────────────── Configuração ─────────────────────────────

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const RC_PATH = path.join(ROOT, "lighthouserc.json");
const OUT_ROOT = path.join(ROOT, "test-results", "lighthouse");
/**
 * Diretório de trabalho do LHCI (o `.lighthouseci/` dele nasce no cwd): fica no temp do sistema, não na raiz do repositório
 * (não é ignorado pelo git) nem em `test-results/` (o Playwright apaga a pasta inteira no início de cada `playwright test`).
 * É recriado a cada execução e apagado no fim.
 */
const WORK_DIR = path.join(os.tmpdir(), "bitenglish-lhci");
const LHCI_CLI = path.join(
  path.dirname(createRequire(import.meta.url).resolve("@lhci/cli/package.json")),
  "src",
  "cli.js",
);

const BASE_URL = (process.env.LH_BASE_URL ?? "http://localhost:3100").replace(/\/+$/, "");
const GAME_PREFERENCE = process.env.LH_GAME ?? "crossword";
const SEED_GAMES = Math.max(0, Math.min(3, Number(process.env.LH_SEED_GAMES ?? "2") || 0));
/** Só diagnóstico: `LH_THROTTLING=devtools` troca o throttling simulado pelo aplicado (o gate oficial é o simulado). */
const THROTTLING_OVERRIDE = process.env.LH_THROTTLING === "devtools" ? "devtools" : undefined;

/** Versão dos termos aceita no cadastro (src/lib/legal/types.ts › TERMS_VERSION; docs/dados/modelo.md §15). */
const TERMS_VERSION = "2026-10";
/** Ordem de troca se o jogo pedido não for compatível com a 1ª etapa (do layout mais pesado para o mais leve). */
const GAME_FALLBACKS = ["crossword", "word-search", "hangman", "word-scramble", "memory"];

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

class FatalError extends Error {
  readonly exitCode: number;
  constructor(message: string, exitCode = 2) {
    super(message);
    this.exitCode = exitCode;
  }
}

function assertLocal(url: string, what: string): void {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    throw new FatalError(`${what} inválida: ${url}`);
  }
  if (!LOCAL_HOSTS.has(host) && !host.endsWith(".localhost") && !host.endsWith(".test")) {
    throw new FatalError(
      `${what} precisa ser local (localhost/127.0.0.1); recebido o host "${host}".`,
    );
  }
}

function log(message: string): void {
  process.stdout.write(`[lh] ${message}\n`);
}

// ───────────────────────────── Ambiente ─────────────────────────────

/** Lê o .env.local sem jogar as chaves no `process.env` (os filhos não herdam segredos que não usam). */
function loadSupabaseEnv(): { url: string; key: string } {
  const envPath = path.join(ROOT, ".env.local");
  const fromFile: Record<string, string | undefined> = existsSync(envPath)
    ? parseEnv(readFileSync(envPath, "utf8"))
    : {};
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    fromFile.NEXT_PUBLIC_SUPABASE_URL ??
    "http://127.0.0.1:55321";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    fromFile.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    "";
  if (key === "" || key.includes("EXAMPLE")) {
    throw new FatalError(
      "Chave publishable do Supabase local ausente: defina NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env.local " +
        "(supabase status) e rode de novo.",
    );
  }
  assertLocal(url, "NEXT_PUBLIC_SUPABASE_URL");
  return { url, key };
}

async function checkServer(): Promise<void> {
  try {
    const res = await fetch(`${BASE_URL}/`, {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status !== 200) {
      throw new FatalError(`${BASE_URL}/ respondeu HTTP ${res.status} (esperado 200).`);
    }
    await checkAssets(await res.text());
  } catch (error) {
    if (error instanceof FatalError) throw error;
    throw new FatalError(
      `O servidor não responde em ${BASE_URL}. Suba o build de produção (sem rebuild) e rode de novo:\n` +
        "  set -a && . ./.env.local && set +a && export NEXT_PUBLIC_SITE_URL=http://localhost:3100 " +
        "NEXT_TELEMETRY_DISABLED=1 && pnpm start --port 3100",
    );
  }
}

/**
 * Os CSS/JS de `/_next/static` citados no HTML precisam responder 200. Um `next build` rodado com o servidor no ar
 * reescreve `.next/` e o servidor antigo passa a citar arquivos que não existem mais (CSS → 500 `text/plain`): a página
 * sai sem estilo e o Lighthouse mede outra coisa.
 */
async function checkAssets(html: string): Promise<void> {
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s]+\.(?:css|js)/g) ?? [])];
  const broken: string[] = [];
  for (const asset of assets) {
    const res = await fetch(`${BASE_URL}${asset}`, { signal: AbortSignal.timeout(15_000) });
    await res.arrayBuffer();
    if (res.status !== 200) broken.push(`${asset} → HTTP ${res.status}`);
  }
  if (broken.length > 0) {
    throw new FatalError(
      "O build no ar está inconsistente (o HTML cita arquivos que o servidor não tem; .next/ foi reescrito com o " +
        `servidor rodando?). Peça ao lead para subir o build de novo:\n  ${broken.join("\n  ")}`,
      3,
    );
  }
}

/** % de CPU ocupada da máquina numa janela curta (o `os.loadavg()` é sempre 0 no Windows). */
async function sampleCpuBusy(ms = 1500): Promise<number> {
  const snap = () =>
    os.cpus().reduce(
      (acc, cpu) => {
        const t = cpu.times;
        acc.idle += t.idle;
        acc.total += t.user + t.nice + t.sys + t.irq + t.idle;
        return acc;
      },
      { idle: 0, total: 0 },
    );
  const a = snap();
  await new Promise((resolve) => setTimeout(resolve, ms));
  const b = snap();
  const total = b.total - a.total;
  return total > 0 ? Math.round((1 - (b.idle - a.idle) / total) * 100) : 0;
}

// ───────────────────────────── Dados do aluno (API) ─────────────────────────────

type GameTypeRow = {
  code: string;
  min_items: number;
  min_seconds: number;
  min_seconds_per_item: number;
  uses_sentences: boolean;
};
type StageRow = { id: string; position: number; unlocked: boolean };
type LevelRow = { position: number; stages: StageRow[] };
type StageContent = {
  words: { id: string }[];
  sentences: { id: string }[];
  suggested_games: string[];
  compatible_games: string[];
};
type GameResult = { status: string; xp_awarded: number; xp_total: number };

type Seeded = {
  userId: string;
  email: string;
  password: string;
  client: SupabaseClient;
  stageId: string;
  gameSlug: string;
  gameNote: string;
  played: { code: string; status: string; xp: number }[];
  xpTotal: number;
};

async function rpc<T>(
  client: SupabaseClient,
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new FatalError(`${fn}: ${error.code ?? ""} ${error.message}`);
  return data as T;
}

/** `game_types.code` → slug da rota (src/lib/games.ts: só `scramble` foge da regra `_` → `-`). */
const slugFromCode = (code: string) =>
  code === "scramble" ? "word-scramble" : code.replace(/_/g, "-");
const codeFromSlug = (slug: string) =>
  slug === "word-scramble" ? "scramble" : slug.replace(/-/g, "_");

async function seedStudent(supabaseUrl: string, publishableKey: string): Promise<Seeded> {
  const email = `lh-${Date.now()}@bitenglish.test`;
  const password = `Lh-${randomUUID()}`;
  const client = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const signUp = await client.auth.signUp({
    email,
    password,
    options: { data: { terms_version: TERMS_VERSION, adult_confirmed: true } },
  });
  if (signUp.error || !signUp.data.user || !signUp.data.session) {
    throw new FatalError(
      `cadastro no Supabase local falhou: ${signUp.error?.message ?? "sem sessão"}`,
    );
  }
  const userId = signUp.data.user.id;
  const onboarding = await client
    .from("profiles")
    .update({ display_name: "Aluno LH", onboarded_at: new Date().toISOString() })
    .eq("id", userId);
  if (onboarding.error) throw new FatalError(`onboarding: ${onboarding.error.message}`);

  const typesRes = await client
    .from("game_types")
    .select("code, min_items, min_seconds, min_seconds_per_item, uses_sentences");
  if (typesRes.error) throw new FatalError(`game_types: ${typesRes.error.message}`);
  const gameTypes = new Map((typesRes.data as GameTypeRow[]).map((g) => [g.code, g]));

  const levels = await rpc<LevelRow[]>(client, "get_study_path");
  const first = levels
    .slice()
    .sort((a, b) => a.position - b.position)
    .flatMap((l) => l.stages.slice().sort((a, b) => a.position - b.position))[0];
  if (!first?.unlocked)
    throw new FatalError("get_study_path não devolveu uma 1ª etapa desbloqueada.");
  const content = await rpc<StageContent>(client, "get_stage_content", { p_stage_id: first.id });

  // Jogo medido: o pedido (padrão cruzadas), se compatível com a 1ª etapa; senão o 1º compatível da lista de troca.
  const compatible = new Set(content.compatible_games);
  let gameSlug = GAME_PREFERENCE;
  let gameNote = `${GAME_PREFERENCE} (compatível com a 1ª etapa)`;
  if (!compatible.has(codeFromSlug(GAME_PREFERENCE))) {
    const fallback =
      GAME_FALLBACKS.find((slug) => compatible.has(codeFromSlug(slug))) ??
      slugFromCode(content.compatible_games[0] ?? "");
    if (fallback === "") throw new FatalError("A 1ª etapa não tem jogo compatível.");
    gameNote = `${fallback} (${GAME_PREFERENCE} não é compatível com a 1ª etapa: ${content.compatible_games.join(", ")})`;
    gameSlug = fallback;
  }

  // Partidas semeadas (para o Início e o Ranking não ficarem vazios): jogos sugeridos, perfeitas, no tempo mínimo.
  const played: Seeded["played"] = [];
  let xpTotal = 0;
  for (const code of content.suggested_games.slice(0, SEED_GAMES)) {
    const game = gameTypes.get(code);
    if (!game) continue;
    const material = game.uses_sentences ? content.sentences.length : content.words.length;
    const items = Math.min(game.min_items, material);
    const started = await rpc<{ session_id: string }>(client, "start_game_session", {
      p_stage_id: first.id,
      p_game_type: code,
      p_mode: "stage",
    });
    const waitMs =
      Math.ceil(Math.max(game.min_seconds, game.min_seconds_per_item * items) * 1000) + 1200;
    log(
      `partida semeada: ${code} (${items} itens, espera antifraude de ${Math.round(waitMs / 1000)} s)`,
    );
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    const result = await rpc<GameResult>(client, "complete_game_session", {
      p_session_id: started.session_id,
      p_correct: items,
      p_wrong: 0,
      p_items: items,
      p_word_results: content.words.slice(0, items).map((w) => ({ word_id: w.id, correct: true })),
    });
    played.push({ code, status: result.status, xp: result.xp_awarded });
    xpTotal = result.xp_total;
  }

  return {
    userId,
    email,
    password,
    client,
    stageId: first.id,
    gameSlug,
    gameNote,
    played,
    xpTotal,
  };
}

// ───────────────────────────── Sessão do navegador ─────────────────────────────

/** Login pela tela /entrar no Chromium do Playwright; devolve o cabeçalho Cookie (nunca impresso) e os valores. */
async function browserSessionCookie(
  email: string,
  password: string,
): Promise<{ header: string; values: string[] }> {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL: BASE_URL });
    const page = await context.newPage();
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL(/\/inicio/, { timeout: 30_000 });
    const cookies = await context.cookies(BASE_URL);
    if (cookies.length === 0) throw new FatalError("O login não gravou cookies de sessão.");
    return {
      header: cookies.map((c) => `${c.name}=${c.value}`).join("; "),
      values: cookies.map((c) => c.value).filter((v) => v.length >= 16),
    };
  } finally {
    await browser.close();
  }
}

/** Cada página do app precisa responder 200 com o cookie (sem redirect para /entrar) antes de gastar o Lighthouse. */
async function checkAuthenticated(urls: string[], cookie: string): Promise<void> {
  for (const url of urls) {
    const res = await fetch(url, {
      headers: { Cookie: cookie },
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status !== 200) {
      throw new FatalError(
        `${new URL(url).pathname} respondeu HTTP ${res.status} com a sessão (Location: ${res.headers.get("location") ?? "—"}).`,
      );
    }
  }
}

// ───────────────────────────── LHCI ─────────────────────────────

type Rc = {
  ci: { collect: Record<string, unknown>; assert: unknown; upload: Record<string, unknown> };
};

function writeRunRc(file: string, patch: (rc: Rc) => void): void {
  const rc = JSON.parse(readFileSync(RC_PATH, "utf8")) as Rc;
  if (THROTTLING_OVERRIDE) {
    const settings = (rc.ci.collect.settings ?? {}) as Record<string, unknown>;
    rc.ci.collect.settings = { ...settings, throttlingMethod: THROTTLING_OVERRIDE };
  }
  patch(rc);
  writeFileSync(file, JSON.stringify(rc, null, 2));
}

/** Valores do cookie da sessão: nunca chegam ao terminal (ver `lhci`). */
const SECRETS: string[] = [];

const redact = (text: string) =>
  SECRETS.reduce((acc, secret) => acc.split(secret).join("<redacted>"), text);

/**
 * Roda o CLI do LHCI. A saída passa por `redact` linha a linha: quando o Lighthouse falha, o LHCI imprime o começo do
 * LHR, e o LHR leva `configSettings.extraHeaders` (o Cookie).
 */
function lhci(args: string[]): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [LHCI_CLI, ...args], {
      cwd: WORK_DIR,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const pipeRedacted = (from: NodeJS.ReadableStream, to: NodeJS.WriteStream) => {
      let pending = "";
      from.setEncoding("utf8");
      from.on("data", (chunk: string) => {
        pending += chunk;
        const cut = pending.lastIndexOf("\n");
        if (cut === -1) return;
        to.write(redact(pending.slice(0, cut + 1)));
        pending = pending.slice(cut + 1);
      });
      from.on("end", () => {
        if (pending) to.write(redact(pending));
      });
    };
    pipeRedacted(child.stdout, process.stdout);
    pipeRedacted(child.stderr, process.stderr);
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  });
}

type Lhr = {
  requestedUrl: string;
  finalUrl?: string;
  finalDisplayedUrl?: string;
  runtimeError?: { code: string; message: string };
  configSettings: Record<string, unknown>;
  categories: Record<string, { score: number | null }>;
  audits: Record<
    string,
    {
      numericValue?: number;
      details?: { items?: { items?: { node?: { nodeLabel?: string } }[] }[] };
    }
  >;
};

/** Texto do estado de erro das cascas do app (`src/app/(app)/**\/layout.tsx`, ErrorState). */
const ERROR_STATE_TEXT = /Não deu para carregar|Verifique sua conexão e tente de novo/;

const lcpElementText = (lhr: Lhr): string =>
  lhr.audits["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node
    ?.nodeLabel ?? "";

function savedLhrFiles(): string[] {
  const dir = path.join(WORK_DIR, ".lighthouseci");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^lhr-\d+\.json$/.test(f))
    .map((f) => path.join(dir, f));
}

/**
 * O Lighthouse copia `extraHeaders` (o Cookie) para `lhr.configSettings`: apaga antes do assert/upload e remove os
 * HTML que o collect gerou com o LHR original (o upload gera os HTML de novo a partir do JSON limpo).
 */
function scrubSavedLhrs(): Lhr[] {
  const dir = path.join(WORK_DIR, ".lighthouseci");
  for (const file of readdirSync(dir).filter((f) => /^lhr-\d+\.html$/.test(f))) {
    rmSync(path.join(dir, file));
  }
  return savedLhrFiles().map((file) => {
    const lhr = JSON.parse(readFileSync(file, "utf8")) as Lhr;
    if (lhr.configSettings.extraHeaders) lhr.configSettings.extraHeaders = null;
    writeFileSync(file, JSON.stringify(lhr));
    return lhr;
  });
}

function findSecretLeaks(dirs: string[], secrets: string[]): string[] {
  const leaks: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (secrets.some((s) => readFileSync(full, "utf8").includes(s))) leaks.push(full);
    }
  };
  dirs.forEach(walk);
  return leaks;
}

// ───────────────────────────── Tabela ─────────────────────────────

const median = (values: number[]): number => {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor((sorted.length - 1) / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid]! + sorted[mid + 1]!) / 2;
};

type Row = {
  url: string;
  runs: number;
  perf: number;
  a11y: number;
  bp: number;
  seo: number;
  lcpMs: number;
  cls: number;
  tbtMs: number;
};

function summarize(lhrs: Lhr[]): Row[] {
  const byUrl = new Map<string, Lhr[]>();
  for (const lhr of lhrs)
    byUrl.set(lhr.requestedUrl, [...(byUrl.get(lhr.requestedUrl) ?? []), lhr]);
  const score = (list: Lhr[], id: string) =>
    Math.round(median(list.map((l) => (l.categories[id]?.score ?? 0) * 100)));
  const metric = (list: Lhr[], id: string) =>
    median(list.map((l) => l.audits[id]?.numericValue ?? NaN));
  return [...byUrl.entries()].map(([url, list]) => ({
    url,
    runs: list.length,
    perf: score(list, "performance"),
    a11y: score(list, "accessibility"),
    bp: score(list, "best-practices"),
    seo: score(list, "seo"),
    lcpMs: Math.round(metric(list, "largest-contentful-paint")),
    cls: Number(metric(list, "cumulative-layout-shift").toFixed(3)),
    tbtMs: Math.round(metric(list, "total-blocking-time")),
  }));
}

function printTable(rows: Row[]): void {
  const header = ["URL", "Perf", "A11y", "BP", "SEO", "LCP", "CLS", "TBT", "Exec."];
  const lines = rows.map((r) => {
    const u = new URL(r.url);
    return [
      u.pathname + u.search.replace(/etapa=[0-9a-f-]{36}/i, "etapa=<1ª>"),
      String(r.perf),
      String(r.a11y),
      String(r.bp),
      String(r.seo),
      `${(r.lcpMs / 1000).toFixed(2)} s`,
      r.cls.toFixed(3),
      `${r.tbtMs} ms`,
      String(r.runs),
    ];
  });
  const widths = header.map((h, i) => Math.max(h.length, ...lines.map((l) => l[i]!.length)));
  const fmt = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i]!)).join(" | ");
  const mode = THROTTLING_OVERRIDE
    ? `throttling ${THROTTLING_OVERRIDE} — DIAGNÓSTICO, não é o gate`
    : "throttling simulado";
  process.stdout.write(`\nMedianas (Lighthouse mobile, ${mode}):\n${fmt(header)}\n`);
  process.stdout.write(`${widths.map((w) => "-".repeat(w)).join("-|-")}\n`);
  for (const line of lines) process.stdout.write(`${fmt(line)}\n`);
}

// ───────────────────────────── Principal ─────────────────────────────

async function main(): Promise<number> {
  assertLocal(BASE_URL, "LH_BASE_URL");
  await checkServer();
  const supabase = loadSupabaseEnv();
  log(`servidor ok em ${BASE_URL}`);

  const seeded = await seedStudent(supabase.url, supabase.key);
  log(
    `aluno novo criado (${seeded.played.length} partida(s) semeada(s), ${seeded.xpTotal} XP); jogo medido: ${seeded.gameNote}`,
  );

  const runRcLanding = path.join(WORK_DIR, "lighthouserc.landing.json");
  const runRcApp = path.join(WORK_DIR, "lighthouserc.app.json");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outputDir = path.join(OUT_ROOT, `run-${stamp}`);

  try {
    const cookie = await browserSessionCookie(seeded.email, seeded.password);
    SECRETS.push(...cookie.values);
    const appUrls = [
      `${BASE_URL}/inicio`,
      `${BASE_URL}/jogos/${seeded.gameSlug}/jogar?etapa=${seeded.stageId}`,
      `${BASE_URL}/ranking`,
    ];
    await checkAuthenticated(appUrls, cookie.header);
    log("sessão do navegador ok (cookie montado, não impresso); páginas do app respondem 200");

    rmSync(WORK_DIR, { recursive: true, force: true });
    mkdirSync(WORK_DIR, { recursive: true });
    const chromePath = chromium.executablePath();
    // Landing: visitante anônimo (sem Cookie), como o tráfego real dela.
    writeRunRc(runRcLanding, (rc) => {
      rc.ci.collect.url = [`${BASE_URL}/`];
      rc.ci.collect.chromePath = chromePath;
      rc.ci.upload.outputDir = outputDir;
    });
    // App: mesmas configurações + Cookie da sessão em todas as requisições.
    writeRunRc(runRcApp, (rc) => {
      rc.ci.collect.url = appUrls;
      rc.ci.collect.chromePath = chromePath;
      const settings = (rc.ci.collect.settings ?? {}) as Record<string, unknown>;
      rc.ci.collect.settings = { ...settings, extraHeaders: { Cookie: cookie.header } };
      rc.ci.upload.outputDir = outputDir;
    });

    const cpuBefore = await sampleCpuBusy();
    log(
      `CPU da máquina antes do collect: ${cpuBefore}% ocupada (${os.cpus().length} núcleos lógicos)`,
    );
    const startedAt = Date.now();
    if ((await lhci(["collect", `--config=${runRcLanding}`])) !== 0) {
      throw new FatalError("lhci collect (landing) falhou.", 3);
    }
    if ((await lhci(["collect", "--additive", `--config=${runRcApp}`])) !== 0) {
      throw new FatalError("lhci collect (app) falhou.", 3);
    }
    rmSync(runRcApp, { force: true });
    const cpuAfter = await sampleCpuBusy();
    await checkServer(); // o build não pode ter mudado durante a coleta
    const lhrs = scrubSavedLhrs();

    // Execução que mediu a página errada não vale: redirect (sessão recusada → /entrar) ou o estado de erro da casca
    // ("Não deu para carregar seu perfil", HTTP 200) quando outra frente reseta o banco no meio e o aluno some.
    const problems = lhrs.flatMap((lhr) => {
      const final = lhr.finalDisplayedUrl ?? lhr.finalUrl ?? "";
      if (lhr.runtimeError) return [`${lhr.requestedUrl}: ${lhr.runtimeError.code}`];
      if (new URL(final).pathname !== new URL(lhr.requestedUrl).pathname) {
        return [`${lhr.requestedUrl} terminou em ${new URL(final).pathname}`];
      }
      if (ERROR_STATE_TEXT.test(lcpElementText(lhr))) {
        return [
          `${lhr.requestedUrl} mostrou o estado de erro ("${lcpElementText(lhr).slice(0, 60)}…")`,
        ];
      }
      return [];
    });
    const profile = await seeded.client
      .from("profiles")
      .select("id")
      .eq("id", seeded.userId)
      .maybeSingle();
    if (profile.error || !profile.data) {
      problems.push("o perfil do aluno de medição sumiu durante a coleta (reset do banco?)");
    }
    if (problems.length > 0) {
      throw new FatalError(
        `Execução inválida (rode de novo; se o aluno sumiu, outra frente resetou o banco):\n  ${problems.join("\n  ")}`,
        3,
      );
    }

    const assertCode = await lhci(["assert", `--config=${runRcLanding}`]);
    const uploadCode = await lhci(["upload", `--config=${runRcLanding}`]);
    if (uploadCode !== 0) throw new FatalError("lhci upload (filesystem) falhou.", 3);

    const rows = summarize(lhrs);
    printTable(rows);
    // O upload acabou de criar a pasta; recria se uma execução do Playwright apagou `test-results/` no meio.
    mkdirSync(outputDir, { recursive: true });
    const assertionResults = path.join(WORK_DIR, ".lighthouseci", "assertion-results.json");
    if (existsSync(assertionResults)) {
      writeFileSync(path.join(outputDir, "assertion-results.json"), readFileSync(assertionResults));
    }
    writeFileSync(
      path.join(outputDir, "summary.json"),
      JSON.stringify(
        {
          baseUrl: BASE_URL,
          throttlingMethod: THROTTLING_OVERRIDE ?? "simulate",
          startedAt: new Date(startedAt).toISOString(),
          durationS: Math.round((Date.now() - startedAt) / 1000),
          cpuBusyBeforePct: cpuBefore,
          cpuBusyAfterPct: cpuAfter,
          logicalCpus: os.cpus().length,
          lighthouseVersion: (lhrs[0] as unknown as { lighthouseVersion?: string })
            ?.lighthouseVersion,
          game: seeded.gameNote,
          seededGames: seeded.played,
          assertExitCode: assertCode,
          medians: rows,
        },
        null,
        2,
      ),
    );

    const leaks = findSecretLeaks([outputDir, WORK_DIR], SECRETS);
    if (leaks.length > 0) {
      throw new FatalError(
        `O cookie da sessão apareceu em: ${leaks.join(", ")} (apague esses arquivos).`,
        4,
      );
    }
    log(
      `relatórios em ${path.relative(ROOT, outputDir)} (HTML/JSON + manifest.json + summary.json)`,
    );
    log(
      `CPU ocupada: ${cpuBefore}% antes, ${cpuAfter}% depois; ${Math.round((Date.now() - startedAt) / 1000)} s`,
    );
    log(assertCode === 0 ? "asserções: OK" : `asserções: FALHARAM (exit ${assertCode})`);
    return assertCode;
  } finally {
    rmSync(WORK_DIR, { recursive: true, force: true });
    // Encerra todas as sessões do aluno de medição (o cookie usado pelo Lighthouse deixa de valer).
    await seeded.client.auth.signOut({ scope: "global" }).catch(() => undefined);
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    const exitCode = error instanceof FatalError ? error.exitCode : 1;
    process.stderr.write(`[lh] ERRO: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = exitCode;
  },
);
