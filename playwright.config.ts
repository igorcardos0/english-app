import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);

// Env fictícia e válida para o servidor de teste (nenhum segredo real; o smoke não acessa o Supabase).
// Variáveis já definidas no shell têm precedência (o Playwright repassa `process.env` ao servidor).
const E2E_DEFAULT_ENV: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_EXAMPLE_not_a_real_key",
  NEXT_PUBLIC_SITE_URL: BASE_URL,
  SUPABASE_SECRET_KEY: "sb_secret_EXAMPLE_not_a_real_key",
  AI_TUTOR_ENABLED: "false",
  NEXT_TELEMETRY_DISABLED: "1",
};

const serverEnv = Object.fromEntries(
  Object.entries(E2E_DEFAULT_ENV).filter(([key]) => process.env[key] === undefined),
);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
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
