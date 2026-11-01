import { randomUUID } from "node:crypto";

import { test as base, expect, type Page } from "@playwright/test";

/**
 * E2E da casca (O1-FE-01.3): cadastro → onboarding → Início; aluno em /admin → 404; exclusão de conta pela tela;
 * página offline. Fixture automática (SR-FE-65): qualquer `securitypolicyviolation` ou erro de CSP no console
 * falha o teste.
 *
 * Os casos (a)–(c) precisam do Supabase local com as chaves reais. Com as chaves fictícias do
 * playwright.config.ts eles são pulados. Para rodar com as chaves do .env.local (sem imprimir valores):
 *   set -a; . ./.env.local; set +a; pnpm exec playwright test tests/e2e/shell.spec.ts
 */
const test = base.extend<{ cspGuard: void }>({
  cspGuard: [
    async ({ page }, use) => {
      const violations: string[] = [];
      await page.exposeFunction("__bitReportCspViolation", (detail: string) => {
        violations.push(detail);
      });
      await page.addInitScript(() => {
        document.addEventListener(
          "securitypolicyviolation",
          (event) => {
            const report = (window as unknown as { __bitReportCspViolation?: (d: string) => void })
              .__bitReportCspViolation;
            report?.(`${event.violatedDirective} ${event.blockedURI} @ ${event.documentURI}`);
          },
          true,
        );
      });
      page.on("console", (message) => {
        if (message.type() === "error" && /content.security.policy/i.test(message.text())) {
          violations.push(`console: ${message.text()}`);
        }
      });
      await use();
      expect(violations, "violações de CSP (SR-FE-65)").toEqual([]);
    },
    { auto: true },
  ],
});

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const HAS_LOCAL_SUPABASE = PUBLISHABLE_KEY !== "" && !PUBLISHABLE_KEY.includes("EXAMPLE");
const SKIP_REASON =
  "Precisa do Supabase local com as chaves reais: exporte as variáveis do .env.local antes de rodar " +
  "(ver tests/e2e/shell.spec.ts e o relatório O1-FE-01.3).";

const STUDENT_NAME = "Teste E2E";

async function continueStep(page: Page, nextStep: string) {
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(new RegExp(`[?&]passo=${nextStep}(&|$)`));
}

test.describe("conta do aluno: cadastro → onboarding → Início → exclusão", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(!HAS_LOCAL_SUPABASE, SKIP_REASON);

  // Credenciais fictícias geradas a cada execução (só existem no Supabase local, apagadas no caso c).
  let email = "";
  let password = "";

  test.beforeAll(({}, testInfo) => {
    email = `e2e-${Date.now()}-${testInfo.project.name}@bitenglish.test`;
    password = `E2e-${randomUUID()}`;
  });

  test("(a) cadastra, conclui o onboarding e chega ao Início", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/cadastrar");
    await expect(
      page.getByRole("heading", { level: 1, name: "Crie sua conta grátis" }),
    ).toBeVisible();

    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    const submit = page.getByRole("button", { name: "Criar conta grátis" });
    const terms = page.getByRole("checkbox", { name: /Li e aceito os Termos de uso/ });
    const adult = page.getByRole("checkbox", { name: "Tenho 18 anos ou mais." });
    await expect(terms).not.toBeChecked();
    await expect(adult).not.toBeChecked();
    await expect(submit).toBeDisabled();
    await terms.check();
    await expect(submit).toBeDisabled();
    await adult.check();
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(page).toHaveURL(/\/onboarding/, { timeout: 30_000 });
    await expect(
      page.getByRole("heading", { level: 1, name: "Como quer ser chamado?" }),
    ).toBeVisible();
    await page.getByLabel("Nome de exibição").fill(STUDENT_NAME);
    await continueStep(page, "2");
    await expect(page.getByRole("heading", { level: 1, name: "Escolha seu avatar" })).toBeVisible();
    await continueStep(page, "3");
    await expect(
      page.getByRole("heading", { level: 1, name: "Quanto tempo por dia?" }),
    ).toBeVisible();
    await continueStep(page, "4");
    await expect(
      page.getByRole("heading", { level: 1, name: "Tem um código de turma?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Pular" }).first().click();

    // Passo 5 só aparece onde dá para instalar (iOS Safari, Android com beforeinstallprompt).
    await expect(page).toHaveURL(/[?&]passo=(5|6)(&|$)/);
    if (/[?&]passo=5(&|$)/.test(page.url())) {
      await expect(
        page.getByRole("heading", { level: 1, name: "Instale o BitEnglish" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Agora não" }).click();
    }
    await expect(page).toHaveURL(/[?&]passo=6(&|$)/);
    await expect(
      page.getByRole("heading", { level: 1, name: /Quer um lembrete por dia\?/ }),
    ).toBeVisible();
    await continueStep(page, "fim");

    await expect(
      page.getByRole("heading", { level: 1, name: `Tudo pronto, ${STUDENT_NAME}!` }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Começar a primeira etapa" }).click();
    await expect(page).toHaveURL(/\/inicio$/, { timeout: 30_000 });
    await expect(
      page.getByRole("heading", { level: 1, name: `Olá, ${STUDENT_NAME}` }),
    ).toBeVisible();

    // SR-FE-04: nenhum token no armazenamento do navegador.
    const stored = await page.evaluate(() => [
      ...Object.keys(window.localStorage),
      ...Object.keys(window.sessionStorage),
    ]);
    expect(stored.filter((key) => key.startsWith("sb-"))).toEqual([]);
  });

  test("(b) o aluno não vê a área admin (404)", async ({ page }) => {
    await signIn(page, email, password);
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
  });

  test("(c) exclui a conta pela tela e o login seguinte falha", async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, email, password);
    await page.goto("/perfil/configuracoes/excluir-conta");
    await expect(page.getByRole("heading", { level: 1, name: "Excluir conta" })).toBeVisible();

    const remove = page.getByRole("button", { name: "Excluir minha conta" });
    await page.getByLabel("Senha atual", { exact: true }).fill(`${password}-errada`);
    await expect(remove).toBeDisabled();
    await page.getByLabel("Para confirmar, digite EXCLUIR").fill("EXCLUIR");
    await expect(remove).toBeEnabled();
    await remove.click();
    await expect(page.getByText("Senha incorreta.")).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/perfil\/configuracoes\/excluir-conta$/);

    await page.getByLabel("Senha atual", { exact: true }).fill(password);
    await remove.click();
    await expect(page).toHaveURL(/\/entrar/, { timeout: 30_000 });
    await expect(
      page.getByText("Sua conta foi excluída. Obrigado por estudar com a gente."),
    ).toBeVisible();

    await fillSignIn(page, email, password);
    await expect(
      page.getByRole("alert").filter({ hasText: "E-mail ou senha inválidos" }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/entrar/);
  });
});

test("(d) /offline responde 200 e mostra a página offline", async ({ page }) => {
  const response = await page.goto("/offline");
  expect(response?.status()).toBe(200);
  await expect(page.getByText("Sem internet por aqui")).toBeVisible();
});

async function fillSignIn(page: Page, userEmail: string, userPassword: string) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(userEmail);
  await page.getByLabel("Senha", { exact: true }).fill(userPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

async function signIn(page: Page, userEmail: string, userPassword: string) {
  await fillSignIn(page, userEmail, userPassword);
  await expect(page).toHaveURL(/\/inicio$/, { timeout: 30_000 });
}
