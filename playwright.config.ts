import { existsSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

// Porta do servidor de produção dos E2E (padrão 3100). `E2E_PORT` permite apontar para outro `next start` do mesmo build
// quando o 3100 está ocupado por um processo que não é desta execução.
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

// Fora do CI, o `.env.local` (Supabase local, chaves de push e cron de desenvolvimento) é carregado sozinho, para que
// `pnpm test:e2e` rode tudo sem `set -a; . ./.env.local`. `process.loadEnvFile` (Node 24) não sobrescreve variáveis
// já definidas no shell. No CI, as variáveis vêm do workflow (docs/infra/ci-e2e-supabase.md).
if (!isCI && existsSync(".env.local")) process.loadEnvFile(".env.local");

// Env fictícia e válida para o servidor de teste quando nada foi definido (nenhum segredo real). Com ela, as specs que
// precisam do Supabase pulam sozinhas (`tests/e2e/fixtures/env.ts`).
const E2E_DEFAULT_ENV: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_EXAMPLE_not_a_real_key",
  SUPABASE_SECRET_KEY: "sb_secret_EXAMPLE_not_a_real_key",
  AI_TUTOR_ENABLED: "false",
  NEXT_TELEMETRY_DISABLED: "1",
};

const serverEnv: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(E2E_DEFAULT_ENV).filter(([key]) => process.env[key] === undefined),
  ),
  // Links de e-mail, canonical e redirects do servidor apontam para o mesmo endereço que os testes abrem.
  NEXT_PUBLIC_SITE_URL: BASE_URL,
};

export default defineConfig({
  testDir: "./tests/e2e",
  // Subpasta própria: o Playwright apaga o `outputDir` inteiro a cada execução e levava junto os relatórios do
  // Lighthouse em `test-results/lighthouse/` (QA-LH-04).
  outputDir: "test-results/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  // Política de QA: instabilidade é detectada, nunca escondida. Nenhuma nova tentativa, nem no CI.
  retries: 0,
  // 3 workers locais: cada teste cria contas, abre partidas e faz login. Com mais, o Supabase local (1 Postgres,
  // 1 GoTrue e 1 Realtime no Docker) e o `next start` de processo único enfileiram as requisições, e as medições de
  // tempo (chat < 1 s, RNF-04) ficam distorcidas. No CI (runner de 2 vCPU), 2.
  workers: isCI ? 2 : 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    { name: "mobile-webkit", use: { ...devices["iPhone 14"] } },
  ],
  webServer: {
    // Build de produção + `next start`: mesmo artefato que vai para a Vercel, sem compilação sob
    // demanda (o `next dev` deixa o primeiro acesso lento e instável no WebKit). Localmente,
    // reaproveita um servidor que já esteja rodando na porta.
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !isCI,
    timeout: 240_000,
    env: serverEnv,
    stdout: "pipe",
    stderr: "pipe",
  },
});
