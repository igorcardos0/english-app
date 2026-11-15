import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { fillSignIn, loginViaUi } from "./fixtures/auth";
import { HAS_LOCAL_SUPABASE, SKIP_REASON } from "./fixtures/env";
import { secretClient, uniqueTag } from "./fixtures/supabase";
import { expect, test } from "./fixtures/test";

/**
 * Fluxos críticos 1 e 2 (PLANO §13; RF-02, RF-03, RF-23):
 *  1. cadastro com os checkboxes 18+ e Termos → onboarding completo → Início;
 *  2. login, logout e recuperação de senha; erros de credencial e de e-mail inválido;
 * mais a exclusão da própria conta (§13.5) e o 404 real do aluno em /admin.
 * Microcopy: docs/design/ux/auth.md e onboarding.md.
 */

async function continueStep(page: Page, nextStep: string) {
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(new RegExp(`[?&]passo=${nextStep}(&|$)`));
}

test.describe("cadastro → onboarding → Início", () => {
  test.skip(!HAS_LOCAL_SUPABASE, SKIP_REASON);

  test("cadastra com 18+ e Termos, conclui os 6 passos e chega ao Início", async ({
    page,
    browserName,
  }) => {
    test.setTimeout(120_000);
    const email = `e2e-cadastro-${uniqueTag()}-${Date.now()}@bitenglish.test`;
    const password = `E2e-${randomUUID()}`;
    const name = `Novo ${uniqueTag(4)}`;
    // O usuário nasce pela UI: o id só é conhecido depois, para a limpeza.
    test.info().annotations.push({ type: "conta", description: email });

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

    try {
      await expect(page).toHaveURL(/\/onboarding/, { timeout: 30_000 });
      await expect(
        page.getByRole("heading", { level: 1, name: "Como quer ser chamado?" }),
      ).toBeVisible();
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Passo 1 de 6");
      await page.getByLabel("Nome de exibição").fill(name);
      await continueStep(page, "2");
      await expect(
        page.getByRole("heading", { level: 1, name: "Escolha seu avatar" }),
      ).toBeVisible();
      await continueStep(page, "3");
      await expect(
        page.getByRole("heading", { level: 1, name: "Quanto tempo por dia?" }),
      ).toBeVisible();
      await continueStep(page, "4");
      await expect(
        page.getByRole("heading", { level: 1, name: "Tem um código de turma?" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Pular" }).first().click();

      // Passo 5 (instalar): só onde dá para instalar. iPhone no Safari (mobile-webkit) → "Já instalei" e "Agora não";
      // o Chromium headless nunca dispara `beforeinstallprompt` (exige o critério de engajamento do Chrome), então
      // o passo é pulado e o fluxo vai direto ao 6 (onboarding.md › Fluxo: "navegador sem suporte").
      if (browserName === "webkit") {
        await expect(page).toHaveURL(/[?&]passo=5(&|$)/);
        await expect(
          page.getByRole("heading", { level: 1, name: "Instale o BitEnglish" }),
        ).toBeVisible();
        await expect(page.getByRole("button", { name: "Já instalei" })).toBeVisible();
        await page.getByRole("button", { name: "Agora não" }).click();
      }
      await expect(page).toHaveURL(/[?&]passo=6(&|$)/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Quer um lembrete por dia?" }),
      ).toBeVisible();

      // Passo 6 (lembrete), exato por projeto (onboarding-flow.tsx, getPushEnvironment):
      //  - mobile-webkit (iPhone 14, Safari fora do app instalado) → "ios-needs-install": explica e mostra "Entendi";
      //  - mobile-chromium (Pixel 7 headless) → `Notification.permission` já é "denied" no Chromium headless, então o
      //    app mostra o aviso de notificações bloqueadas e só "Continuar" (nunca "Ativar lembrete"/"Agora não").
      if (browserName === "webkit") {
        await expect(
          page.getByText("No iPhone, o lembrete só funciona com o app instalado."),
        ).toBeVisible();
        await expect(page.getByRole("button", { name: "Ativar lembrete" })).toHaveCount(0);
        await page.getByRole("button", { name: "Entendi" }).click();
      } else {
        await expect(page.getByRole("status").filter({ hasText: /^Tudo bem\./ })).toBeVisible();
        await expect(page.getByRole("button", { name: "Ativar lembrete" })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Agora não" })).toHaveCount(0);
        await page.getByRole("button", { name: "Continuar" }).click();
      }
      await expect(page).toHaveURL(/[?&]passo=fim(&|$)/);

      await expect(
        page.getByRole("heading", { level: 1, name: `Tudo pronto, ${name}!` }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Começar a primeira etapa" }).click();
      await expect(page).toHaveURL(/\/inicio$/, { timeout: 30_000 });
      await expect(page.getByRole("heading", { level: 1, name: `Olá, ${name}` })).toBeVisible();

      // SR-FE-04: nenhum token no armazenamento do navegador.
      const stored = await page.evaluate(() => [
        ...Object.keys(window.localStorage),
        ...Object.keys(window.sessionStorage),
      ]);
      expect(stored.filter((key) => key.startsWith("sb-"))).toEqual([]);

      // Onboarding concluído: voltar a /onboarding leva ao Início.
      await page.goto("/onboarding");
      await expect(page).toHaveURL(/\/inicio$/);
    } finally {
      // Limpeza do usuário criado pela UI (Admin API: busca pelo e-mail único).
      const admin = secretClient();
      const list = await admin.auth.admin.listUsers({ perPage: 1000 });
      const created = list.data?.users.find((u) => u.email === email);
      if (created) await admin.auth.admin.deleteUser(created.id);
    }
  });
});

test.describe("login, logout e recuperação de senha", () => {
  test("login pela UI → Início; Sair → /entrar; área logada pede login de novo", async ({
    page,
    accounts,
  }) => {
    const student = await accounts.student({ label: "Login" });
    await loginViaUi(page, student);
    await expect(
      page.getByRole("heading", { level: 1, name: `Olá, ${student.name}` }),
    ).toBeVisible();

    await page.goto("/perfil/configuracoes");
    await page.getByRole("button", { name: "Sair", exact: true }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Sair", exact: true }).click();
    await expect(page).toHaveURL(/\/entrar/, { timeout: 15_000 });
    await expect(page.getByText("Você saiu da conta.")).toBeVisible();

    // Sem sessão, a área logada volta para /entrar com o destino guardado.
    await page.goto("/inicio");
    await expect(page).toHaveURL(/\/entrar\?voltar=(%2F|\/)inicio$/);
  });

  test("login: senha errada e e-mail inválido mostram os erros da spec", async ({
    page,
    accounts,
  }) => {
    const student = await accounts.student({ label: "Login" });
    await fillSignIn(page, { email: student.email, password: `${student.password}-errada` });
    await expect(
      page.getByRole("alert").filter({ hasText: "E-mail ou senha inválidos" }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/entrar/);
    // auth.md › Interação: após erro de credencial, a senha é apagada e o foco vai para ela; o e-mail fica.
    await expect(page.getByLabel("Senha", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Senha", { exact: true })).toBeFocused();
    await expect(page.getByLabel("E-mail")).toHaveValue(student.email);

    await page.getByLabel("E-mail").fill("nao-e-email");
    await page.getByLabel("Senha", { exact: true }).fill("qualquer-senha");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByText("Digite um e-mail válido, como voce@exemplo.com.")).toBeVisible();
    await expect(page.getByLabel("E-mail")).toHaveAttribute("aria-invalid", "true");
  });

  test("recuperar senha: envia e mostra a confirmação neutra; e-mail inválido mostra o erro", async ({
    page,
  }) => {
    // QA-E2E-01: sem SMTP próprio a recuperação fica desligada (src/lib/auth/config.ts) e a tela mostra um aviso.
    // Com `NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED=true` o formulário de auth.md › Recuperar senha volta e o teste roda.
    test.skip(
      process.env.NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED !== "true",
      "Recuperação desligada até haver SMTP próprio (D-A2, QA-E2E-01)",
    );
    await page.goto("/recuperar-senha");
    await expect(page.getByRole("heading", { level: 1, name: "Recuperar senha" })).toBeVisible();
    const email = page.getByLabel("E-mail");
    await expect(email).toBeVisible({ timeout: 5_000 });
    await email.fill("nao-e-email");
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByText("Digite um e-mail válido, como voce@exemplo.com.")).toBeVisible();
    const address = `e2e-recuperar-${uniqueTag()}@bitenglish.test`;
    await email.fill(address);
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByRole("status")).toContainText(
      `Se houver uma conta com ${address}, você vai receber um link em alguns minutos.`,
    );
    await expect(page.getByRole("link", { name: "Voltar para Entrar" })).toBeVisible();
  });
});

test.describe("conta do aluno", () => {
  test("o aluno recebe 404 real em /admin", async ({ page, accounts, signIn }) => {
    const student = await accounts.student({ label: "Aluno" });
    await signIn(student);
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { level: 1, name: "Página não encontrada" }),
    ).toBeVisible();
    const pessoas = await page.goto("/admin/pessoas");
    expect(pessoas?.status()).toBe(404);
  });

  test("exclui a conta pela tela (senha errada antes) e o login seguinte falha", async ({
    page,
    accounts,
    signIn,
  }) => {
    test.setTimeout(90_000);
    const student = await accounts.student({ label: "Sai" });
    await signIn(student);
    await page.goto("/perfil/configuracoes/excluir-conta");
    await expect(page.getByRole("heading", { level: 1, name: "Excluir conta" })).toBeVisible();

    const remove = page.getByRole("button", { name: "Excluir minha conta" });
    await page.getByLabel("Senha atual", { exact: true }).fill(`${student.password}-errada`);
    await expect(remove).toBeDisabled();
    await page.getByLabel("Para confirmar, digite EXCLUIR").fill("EXCLUIR");
    await expect(remove).toBeEnabled();
    await remove.click();
    await expect(page.getByText("Senha incorreta.")).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/perfil\/configuracoes\/excluir-conta$/);

    await page.getByLabel("Senha atual", { exact: true }).fill(student.password);
    await remove.click();
    await expect(page).toHaveURL(/\/entrar/, { timeout: 30_000 });
    await expect(
      page.getByText("Sua conta foi excluída. Obrigado por estudar com a gente."),
    ).toBeVisible();

    await fillSignIn(page, student);
    await expect(
      page.getByRole("alert").filter({ hasText: "E-mail ou senha inválidos" }),
    ).toBeVisible({ timeout: 30_000 });
  });
});
