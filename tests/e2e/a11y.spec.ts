import type { Page } from "@playwright/test";

import { auditAtBothWidths } from "./fixtures/a11y";
import {
  completeFirstStage,
  createClass,
  directRoom,
  generalRoomId,
  joinClass,
  makeWordsDue,
  reportContent,
  reportMessage,
  sendMessage,
} from "./fixtures/data";
import { orderedStages, slugOf, stageContent, startFromIntro } from "./fixtures/games";
import { uniqueTag } from "./fixtures/supabase";
import { expect, test } from "./fixtures/test";

/**
 * axe (WCAG 2.0/2.1/2.2 A e AA) em todas as rotas principais, a 360 × 800 e 1440 × 900, com zero serious/critical
 * (RNF-09; O4-QA-01.1 › Entregáveis 4). Cada teste cria os próprios dados e audita a rota com conteúdo real (nunca o
 * esqueleto de carregamento). Rotas com estado (turma, DM, revisão, resultado, moderação) são preparadas pelas RPCs.
 */

/** Conteúdo real na tela: o `h1` esperado visível e nenhum "Carregando…" sobrando no `main`. */
async function ready(page: Page, heading: string | RegExp) {
  await expect(page.getByRole("heading", { level: 1, name: heading }).first()).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole("main").getByText(/^Carregando/)).toHaveCount(0);
}

function visitor(page: Page, path: string, heading: string | RegExp) {
  return async () => {
    await page.goto(path);
    await ready(page, heading);
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Públicas
// ---------------------------------------------------------------------------------------------------------------
const PUBLIC: { path: string; heading: string | RegExp; status?: number }[] = [
  { path: "/", heading: "Inglês de verdade, um bit por dia." },
  { path: "/termos", heading: /Termos de uso/ },
  { path: "/privacidade", heading: /Política de privacidade/ },
  { path: "/offline", heading: /Sem internet por aqui/ },
  { path: "/entrar", heading: "Que bom ver você de novo" },
  { path: "/cadastrar", heading: "Crie sua conta grátis" },
  { path: "/recuperar-senha", heading: /senha/i },
  { path: "/pagina-que-nao-existe-e2e", heading: "Página não encontrada", status: 404 },
];

test.describe("a11y: rotas públicas @a11y", () => {
  for (const route of PUBLIC) {
    test(`axe ${route.path}`, async ({ page }) => {
      await auditAtBothWidths(page, route.path, async () => {
        const response = await page.goto(route.path);
        expect(response?.status()).toBe(route.status ?? 200);
        await ready(page, route.heading);
      });
    });
  }

  test("axe /entrar e /cadastrar com erros de formulário", async ({ page }) => {
    await auditAtBothWidths(page, "/entrar (erro)", async () => {
      await page.goto("/entrar");
      await ready(page, "Que bom ver você de novo");
      await page.getByLabel("E-mail").fill("nao-e-email");
      await page.getByRole("button", { name: "Entrar", exact: true }).click();
      await expect(page.getByLabel("E-mail")).toHaveAttribute("aria-invalid", "true");
    });
    // /recuperar-senha não tem formulário hoje (QA-E2E-01): o estado de erro dela fica no auth.spec.ts.
    await auditAtBothWidths(page, "/cadastrar (erro)", async () => {
      await page.goto("/cadastrar");
      await ready(page, "Crie sua conta grátis");
      await page.getByLabel("E-mail").fill("nao-e-email");
      await page.getByLabel("Senha", { exact: true }).fill("curta");
      await page.getByRole("checkbox", { name: /Li e aceito os Termos de uso/ }).check();
      await page.getByRole("checkbox", { name: "Tenho 18 anos ou mais." }).check();
      await page.getByRole("button", { name: "Criar conta grátis" }).click();
      await expect(page.getByLabel("E-mail")).toHaveAttribute("aria-invalid", "true");
    });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Aluno: rotas sem preparo além do cadastro
// ---------------------------------------------------------------------------------------------------------------
const STUDENT: { path: string; heading: string | RegExp }[] = [
  { path: "/inicio", heading: /^Olá, / },
  { path: "/estudar", heading: /Estudar|Trilha/ },
  { path: "/revisao", heading: "Revisão" },
  { path: "/jogos", heading: "Jogos" },
  { path: "/jogos/quick-quiz", heading: "Quiz relâmpago" },
  { path: "/turma/entrar", heading: "Entrar numa turma" },
  { path: "/chat", heading: "Chat" },
  { path: "/chat/geral", heading: "Geral" },
  { path: "/perfil", heading: /\w/ },
  { path: "/perfil/conquistas", heading: "Conquistas" },
  { path: "/perfil/configuracoes", heading: "Configurações" },
  { path: "/perfil/configuracoes/bloqueados", heading: "Pessoas bloqueadas" },
  { path: "/perfil/configuracoes/excluir-conta", heading: "Excluir conta" },
  { path: "/tutor", heading: "Tutor de IA" },
  { path: "/conta-bloqueada", heading: "Sua conta foi bloqueada" },
];

test.describe("a11y: aluno @a11y", () => {
  for (const route of STUDENT) {
    test(`axe ${route.path}`, async ({ page, accounts, signIn }) => {
      const student = await accounts.student({ label: "Axe" });
      await signIn(student);
      await auditAtBothWidths(page, route.path, visitor(page, route.path, route.heading));
    });
  }

  test("axe /estudar/etapa/[id] e /ranking (Pessoas e Turmas)", async ({
    page,
    accounts,
    signIn,
  }) => {
    const student = await accounts.student({ label: "Axe" });
    await signIn(student);
    const [first] = await orderedStages(student.client);
    await auditAtBothWidths(
      page,
      "/estudar/etapa/[id]",
      visitor(page, `/estudar/etapa/${first!.id}`, "Nível 1 · Etapa 1"),
    );
    await auditAtBothWidths(page, "/ranking (Pessoas)", visitor(page, "/ranking", "Ranking"));
    await auditAtBothWidths(page, "/ranking (Turmas)", async () => {
      await page.goto("/ranking");
      await ready(page, "Ranking");
      await page.getByRole("radio", { name: "Turmas" }).check();
      await expect(
        page.getByRole("status").filter({ hasText: /Ranking de turmas/ }),
      ).toBeAttached();
    });
  });

  test("axe /u/[id], /chat/dm/[id] e bloqueados com uma pessoa", async ({
    page,
    accounts,
    signIn,
  }) => {
    const [student, other, blocked] = await Promise.all([
      accounts.student({ label: "Axe" }),
      accounts.student({ label: "Colega" }),
      accounts.student({ label: "Chato" }),
    ]);
    const room = await directRoom(student, other);
    await sendMessage(other, room, `Hi there ${uniqueTag()}`);
    const block = await student.client
      .from("blocks")
      .insert({ blocker_id: student.id, blocked_id: blocked.id });
    expect(block.error).toBeNull();
    await signIn(student);
    await auditAtBothWidths(page, "/u/[id]", visitor(page, `/u/${other.id}`, other.name));
    await auditAtBothWidths(page, "/chat/dm/[id]", async () => {
      await page.goto(`/chat/dm/${room}`);
      await ready(page, other.name);
      await expect(page.getByRole("log")).toContainText("Hi there");
    });
    await auditAtBothWidths(page, "/perfil/configuracoes/bloqueados (com pessoa)", async () => {
      await page.goto("/perfil/configuracoes/bloqueados");
      await ready(page, "Pessoas bloqueadas");
      await expect(page.getByText(blocked.name)).toBeVisible();
    });
  });

  test("axe /turma e /chat/turma (aluno em turma)", async ({ page, accounts, signIn }) => {
    const [admin, student] = await Promise.all([
      accounts.admin("Gestor"),
      accounts.student({ label: "Axe" }),
    ]);
    const turma = await createClass(admin);
    await joinClass(student, turma.invite_code);
    await signIn(student);
    await auditAtBothWidths(page, "/turma", visitor(page, "/turma", "Minha turma"));
    await auditAtBothWidths(page, "/chat/turma", async () => {
      await page.goto("/chat/turma");
      await ready(page, turma.name);
      await expect(page.getByRole("log")).toBeVisible();
    });
  });

  test("axe com progresso: resultado da etapa, revisão com vencidas, Perfil e Conquistas", async ({
    page,
    accounts,
    signIn,
  }) => {
    test.setTimeout(120_000);
    const student = await accounts.student({ label: "Axe" });
    const { stageId } = await completeFirstStage(student);
    expect(makeWordsDue(student.id)).toBeGreaterThan(0);
    await signIn(student);
    await auditAtBothWidths(page, "/estudar/etapa/[id]/resultado", async () => {
      await page.goto(`/estudar/etapa/${stageId}/resultado`);
      await ready(page, "Etapa 1 concluída!");
      // Se a fila de celebrações (conquistas) abrir por cima, o Dialog entra na auditoria junto com a página.
    });
    await auditAtBothWidths(page, "/revisao (com vencidas)", async () => {
      await page.goto("/revisao");
      await ready(page, "Revisão");
      await expect(
        page.getByRole("link", { name: /^Revisar agora \(\d+ palavras\)$/ }),
      ).toBeVisible();
    });
    await auditAtBothWidths(
      page,
      "/perfil (com progresso)",
      visitor(page, "/perfil", student.name),
    );
    await auditAtBothWidths(
      page,
      "/perfil/conquistas (com desbloqueadas)",
      visitor(page, "/perfil/conquistas", "Conquistas"),
    );
  });

  test("axe tela de jogo: intro e partida em andamento", async ({ page, accounts, signIn }) => {
    const student = await accounts.student({ label: "Axe" });
    await signIn(student);
    const [first] = await orderedStages(student.client);
    const content = await stageContent(student.client, first!.id);
    const game = content.suggested_games[0]!;
    const path = `/estudar/etapa/${first!.id}/jogar/${slugOf(game)}`;
    await auditAtBothWidths(page, `${path} (intro)`, async () => {
      await page.goto(path);
      await expect(page.getByRole("button", { name: "Começar" })).toBeEnabled({ timeout: 30_000 });
    });
    await auditAtBothWidths(page, `${path} (jogando)`, async () => {
      await page.goto(path);
      await startFromIntro(page, "pointer");
      await expect(page.getByRole("button", { name: "Pausar" })).toBeEnabled();
    });
  });

  test("axe /onboarding em cada passo", async ({ page, accounts, signIn, browserName }) => {
    const student = await accounts.student({ label: "Novo", onboarded: false });
    await signIn(student);
    await page.goto("/onboarding");
    const step = async (heading: string | RegExp) => {
      await ready(page, heading);
      await auditAtBothWidths(page, `/onboarding (${String(heading)})`, async () => {
        await ready(page, heading);
      });
    };
    await step("Como quer ser chamado?");
    await page.getByLabel("Nome de exibição").fill(`Novo ${uniqueTag(4)}`);
    await page.getByRole("button", { name: "Continuar" }).click();
    await step("Escolha seu avatar");
    await page.getByRole("button", { name: "Continuar" }).click();
    await step("Quanto tempo por dia?");
    await page.getByRole("button", { name: "Continuar" }).click();
    await step("Tem um código de turma?");
    await page.getByRole("button", { name: "Pular" }).first().click();
    if (browserName === "webkit") {
      // iPhone no Safari: passo 5 (instalar) aparece; no Chromium sem beforeinstallprompt ele é pulado.
      await step("Instale o BitEnglish");
      await page.getByRole("button", { name: "Agora não" }).click();
    }
    await step(/Quer um lembrete por dia\?/);
    await page
      .getByRole("button", { name: browserName === "webkit" ? "Entendi" : "Continuar" })
      .click();
    await step(/^Tudo pronto, /);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Admin (aal2)
// ---------------------------------------------------------------------------------------------------------------
const ADMIN: { path: string; heading: string | RegExp }[] = [
  { path: "/admin", heading: "Administração" },
  { path: "/admin/pessoas", heading: "Pessoas" },
  { path: "/admin/turmas", heading: "Turmas" },
  { path: "/admin/conteudo", heading: "Conteúdo" },
  { path: "/admin/configuracoes", heading: "Configurações" },
  { path: "/admin/auditoria", heading: "Auditoria" },
  { path: "/perfil/configuracoes/seguranca", heading: "Segurança" },
];

test.describe("a11y: admin @a11y", () => {
  for (const route of ADMIN) {
    test(`axe ${route.path}`, async ({ page, accounts, signIn }) => {
      const admin = await accounts.admin("Gestor");
      await signIn(admin);
      await auditAtBothWidths(page, route.path, visitor(page, route.path, route.heading));
    });
  }

  test("axe páginas de detalhe: pessoa, turma, palavra, erros e denúncia", async ({
    page,
    accounts,
    signIn,
  }) => {
    test.setTimeout(120_000);
    const [admin, student, reporter] = await Promise.all([
      accounts.admin("Gestor"),
      accounts.student({ label: "Aluno" }),
      accounts.student({ label: "Denunciante" }),
    ]);
    const turma = await createClass(admin);
    await joinClass(student, turma.invite_code);
    const [first] = await orderedStages(student.client);
    const content = await stageContent(student.client, first!.id);
    const word = content.words[0]!;
    await reportContent(student, word.id, first!.id);
    const message = await sendMessage(
      student,
      await generalRoomId(student),
      `Buy now ${uniqueTag()}`,
    );
    const report = await reportMessage(reporter, message);
    await signIn(admin);

    await auditAtBothWidths(
      page,
      "/admin/pessoas/[id]",
      visitor(page, `/admin/pessoas/${student.id}`, student.name),
    );
    await auditAtBothWidths(
      page,
      "/admin/turmas/[id]",
      visitor(page, `/admin/turmas/${turma.id}`, turma.name),
    );
    await auditAtBothWidths(page, "/admin/conteudo/palavra/[id]", async () => {
      await page.goto(`/admin/conteudo/palavra/${word.id}`);
      await ready(page, /\w/);
      await expect(page.getByRole("main")).toContainText(word.en);
    });
    await auditAtBothWidths(page, "/admin/conteudo/erros (com report)", async () => {
      await page.goto("/admin/conteudo/erros");
      await ready(page, "Conteúdo");
      await expect(page.getByRole("main")).toContainText(word.en);
    });
    await auditAtBothWidths(page, "/admin/moderacao (com denúncia)", async () => {
      await page.goto("/admin/moderacao");
      await ready(page, "Moderação");
      await expect(page.getByRole("main")).toContainText(student.name);
    });
    await auditAtBothWidths(page, "/admin/moderacao/[id]", async () => {
      await page.goto(`/admin/moderacao/${report}`);
      await ready(page, /\w/);
      await expect(page.getByRole("main")).toContainText("Buy now");
    });
  });
});
