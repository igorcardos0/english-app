import type { Page } from "@playwright/test";

import { loginViaUi } from "./fixtures/auth";
import { promoteToAdmin, totp, uniqueTag } from "./fixtures/supabase";
import { expect, test } from "./fixtures/test";

/**
 * Fluxo crítico 6 — admin com aal2 (PLANO §13.4; RF-15, RF-16, RF-20; docs/design/ux/admin/{turmas,pessoas,auditoria}.md;
 * modelo.md §15.2 e §15.4): aluno promovido entra pela UI (aal1), cadastra o TOTP pela tela de Segurança (aal2),
 * cria 2 turmas, o aluno entra pela URL de convite `/t/<código>`, o admin move o aluno para a outra turma, a auditoria
 * registra, o admin bane o aluno e a sessão do aluno (outro aparelho) cai na próxima navegação → /conta-bloqueada.
 * Limpeza: o fixture `accounts` remove o fator TOTP e os dois usuários pela Admin API.
 */

async function createClassViaUi(page: Page, name: string): Promise<string> {
  await page.goto("/admin/turmas");
  await expect(page.getByRole("heading", { level: 1, name: "Turmas" })).toBeVisible();
  await page.getByRole("button", { name: "Nova turma" }).click();
  const dialog = page.getByRole("dialog", { name: "Nova turma" });
  await dialog.getByRole("textbox", { name: "Nome da turma" }).fill(name);
  await dialog.getByRole("radio", { name: "Coroa" }).check();
  await dialog.getByRole("radio", { name: "Colorido" }).check();
  await dialog.getByRole("button", { name: "Criar turma" }).click();
  await expect(page.getByRole("status").filter({ hasText: name })).toBeVisible();
  await expect(dialog).toBeHidden();
  // O código de convite aparece no card da turma ("Copiar código XXXX-XXX").
  const card = page.getByRole("listitem").filter({ has: page.getByRole("link", { name }) });
  const copy = card.getByRole("button", { name: /^Copiar código / });
  await expect(copy).toBeVisible();
  const label = (await copy.getAttribute("aria-label")) ?? (await copy.innerText());
  const code = /([A-Z0-9]{4}-[A-Z0-9]{3})/.exec(label)?.[1] ?? "";
  expect(code, "código de convite").toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{3}$/);
  return code;
}

test("admin aal2: cria turmas, aluno entra pelo código, move, audita e bane; a sessão do aluno cai", async ({
  page,
  accounts,
  openAs,
}) => {
  test.setTimeout(180_000);
  const [student, gestor] = await Promise.all([
    accounts.student({ label: "Aluno" }),
    accounts.student({ label: "Gestor" }),
  ]);
  await promoteToAdmin(gestor.id);

  // Login pela UI (aal1) → /admin exige o 2º fator → cadastro do TOTP na tela de Segurança → aal2.
  await loginViaUi(page, gestor);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/perfil\/configuracoes\/seguranca/, { timeout: 15_000 });
  await page.getByRole("button", { name: "Ativar" }).click();
  // O segredo aparece em texto para quem não consegue ler o QR ("Não consegue escanear? Use esta chave:").
  const key = page.getByText(/^[A-Z2-7][A-Z2-7 ]{15,}$/);
  await expect(key).toBeVisible();
  const secret = (await key.textContent()) ?? "";
  expect(secret.replace(/\s/g, ""), "chave TOTP exibida").toMatch(/^[A-Z2-7]{16,}$/);
  await page.getByLabel("Código de 6 dígitos").fill(totp(secret));
  await page.getByRole("button", { name: "Confirmar e ativar" }).click();
  // A URL do cadastro já contém "?voltar=/admin": espera o caminho mudar de fato.
  await page.waitForURL((url) => url.pathname === "/admin", { timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Administração" })).toBeVisible();

  // 2 turmas novas.
  const firstClass = `Turma E2E ${uniqueTag()}`;
  const secondClass = `Turma E2E ${uniqueTag()}`;
  const firstCode = await createClassViaUi(page, firstClass);
  await createClassViaUi(page, secondClass);

  // O aluno (outro aparelho) entra pela URL de convite: /t/<código> → /turma/entrar?codigo=… preenchido.
  const studentPage = await openAs(student);
  await studentPage.goto(`/t/${firstCode.toLowerCase().replace("-", "")}`);
  await expect(studentPage).toHaveURL(new RegExp(`/turma/entrar\\?codigo=${firstCode}$`));
  await expect(studentPage.getByRole("textbox", { name: "Código da turma" })).toHaveValue(
    firstCode,
  );
  await studentPage.getByRole("button", { name: "Entrar na turma" }).click();
  await expect(
    studentPage.getByRole("heading", { level: 2, name: `Você entrou na ${firstClass}!` }),
  ).toBeVisible();
  await studentPage.goto("/turma");
  await expect(studentPage.getByRole("heading", { level: 1, name: "Minha turma" })).toBeVisible();
  await expect(studentPage.getByRole("main")).toContainText(firstClass);

  // O admin move o aluno para a 2ª turma.
  await page.goto(`/admin/pessoas?q=${encodeURIComponent(student.name)}`);
  await page.getByRole("link", { name: new RegExp(`^${student.name}\\b`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: student.name })).toBeVisible();
  await expect(page.getByRole("main")).toContainText(firstClass);
  await page.getByRole("button", { name: "Mover de turma" }).click();
  const move = page.getByRole("dialog", { name: `Mover ${student.name} para outra turma` });
  await move
    .getByRole("combobox", { name: "Turma de destino" })
    .selectOption({ label: secondClass });
  await move.getByRole("button", { name: "Mover" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: `${student.name} agora está na ${secondClass}.` }),
  ).toBeVisible();
  const membership = await student.client.from("class_members").select("class_id, classes(name)");
  expect(membership.error).toBeNull();
  expect(membership.data).toHaveLength(1);

  // Auditoria: criação das turmas e a troca, com o alvo de cada uma.
  await page.goto("/admin/auditoria");
  await expect(page.getByRole("heading", { level: 1, name: "Auditoria" })).toBeVisible();
  const entries = page.getByRole("main").getByRole("listitem");
  await expect(
    entries.filter({ hasText: "Criou turma" }).filter({ hasText: firstClass }),
  ).toHaveCount(1);
  await expect(
    entries.filter({ hasText: "Criou turma" }).filter({ hasText: secondClass }),
  ).toHaveCount(1);
  await expect(
    entries.filter({ hasText: "Moveu de turma" }).filter({ hasText: student.name }),
  ).toHaveCount(1);

  // O admin bane o aluno.
  await page.goto(`/admin/pessoas/${student.id}`);
  await page.getByRole("button", { name: "Banir" }).click();
  const ban = page.getByRole("alertdialog", { name: `Banir ${student.name}?` });
  await ban
    .getByRole("textbox", { name: "Motivo (a pessoa verá este texto)" })
    .fill("E2E: banimento de teste");
  await ban.getByRole("button", { name: "Banir" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: `Conta de ${student.name} banida.` }),
  ).toBeVisible();
  await page.goto("/admin/auditoria");
  await expect(entries.filter({ hasText: "Baniu" }).filter({ hasText: student.name })).toHaveCount(
    1,
  );

  // A sessão do aluno, aberta no outro aparelho, cai na próxima navegação (modelo.md §15.2 → /conta-bloqueada).
  await studentPage.goto("/inicio");
  await expect(studentPage).toHaveURL(/\/conta-bloqueada$/, { timeout: 15_000 });
  await expect(
    studentPage.getByRole("heading", { level: 1, name: "Sua conta foi bloqueada" }),
  ).toBeVisible();
  // E não volta a entrar: a área logada pede login de novo (a sessão foi encerrada neste aparelho).
  await studentPage.goto("/inicio");
  await expect(studentPage).toHaveURL(/\/(entrar|conta-bloqueada)/);
});
