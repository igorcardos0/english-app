import {
  expectedXp,
  GAME_NAMES,
  loadCatalog,
  orderedStages,
  playGame,
  playViaApi,
  slugOf,
  stageContent,
  UI_PLAYABLE,
} from "./fixtures/games";
import { rpc } from "./fixtures/supabase";
import { expect, test, type Accounts } from "./fixtures/test";

/**
 * Fluxo crítico 3 (PLANO §13.1, RF-05/06/08): estudar uma etapa → XP e sequência atualizados, contra
 * docs/dados/gamificacao.md. Decisão (briefing item 3.3): 2 dos 3 jogos sugeridos vão pela API (mesma RPC que o app
 * chama) e o 3º — o que conclui a etapa — é jogado de verdade pela UI até o ResultPanel e a tela "Etapa concluída",
 * com as respostas derivadas de `get_stage_content`.
 */

type Home = { streak: { current: number; longest: number; played_today: boolean } };

/**
 * Os 3 jogos sugeridos são sorteados por hash fixo do aluno × etapa × jogo (get_stage_content). O jogo da UI precisa
 * estar entre eles e ser um que o jogador de UI resolve; com 7 dos 12 jogos suportados, a chance de um aluno não
 * servir é 10/220 — até 8 alunos novos bastam (falha < 1e-10). Os alunos extras também são apagados no fim.
 */
async function studentWithPlayableStage(accounts: Accounts) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const student = await accounts.student({ label: "Estudo" });
    const [first] = await orderedStages(student.client);
    const content = await stageContent(student.client, first!.id);
    const uiGame = content.suggested_games.find((code) =>
      (UI_PLAYABLE as readonly string[]).includes(code),
    );
    if (uiGame) return { student, stageId: first!.id, content, uiGame };
  }
  throw new Error("nenhum aluno com jogo sugerido jogável pela UI em 8 tentativas");
}

test.describe("estudo: concluir a 1ª etapa", () => {
  test("2 jogos pela API + 1 pela UI → Etapa concluída; XP e sequência na UI e na API", async ({
    page,
    accounts,
    signIn,
  }) => {
    test.setTimeout(180_000);
    const { student, stageId, content, uiGame } = await studentWithPlayableStage(accounts);
    const { settings, gameTypes } = await loadCatalog(student.client);
    expect(content.suggested_games).toHaveLength(3);

    // 2 jogos sugeridos pela API, perfeitos.
    let xpTotal = 0;
    const apiGames = content.suggested_games.filter((code) => code !== uiGame);
    for (const [index, code] of apiGames.entries()) {
      const game = gameTypes.get(code)!;
      const { items, correct, result } = await playViaApi(student.client, {
        stageId,
        game,
        words: content.words,
      });
      expect(result.status, code).toBe("completed");
      expect(result.xp_awarded, `${code}: XP §4`).toBe(expectedXp(settings, correct, items, 0));
      xpTotal += result.xp_awarded;
      expect(result.xp_total).toBe(xpTotal);
      expect(result.streak.current, "sequência §6: 1º dia").toBe(1);
      expect(result.streak.extended, "extended só no 1º jogo do dia").toBe(index === 0);
      expect(result.stage?.games_completed).toBe(index + 1);
      expect(result.stage?.just_completed).toBe(false);
    }

    // 3º jogo pela UI, a partir da tela da etapa.
    await signIn(student);
    await page.goto(`/estudar/etapa/${stageId}`);
    await expect(page.getByRole("heading", { level: 1, name: "Nível 1 · Etapa 1" })).toBeVisible();
    await expect(page.getByText("2 de 3 jogos")).toBeVisible();
    const startedAt = Date.now();
    await page
      .getByRole("region", { name: "Jogos desta etapa" })
      .getByRole("link", { name: new RegExp(`^${GAME_NAMES[uiGame]}\\b`) })
      .click();
    await expect(page).toHaveURL(new RegExp(`/estudar/etapa/${stageId}/jogar/${slugOf(uiGame)}$`));
    const outcome = await playGame(page, {
      game: gameTypes.get(uiGame)!,
      words: content.words,
      startedAt,
    });
    const uiXp = expectedXp(settings, outcome.items, outcome.items, 0);
    await expect(page.getByRole("heading", { level: 1, name: "Partida perfeita!" })).toBeVisible();
    await expect(page.getByText(`${outcome.items} de ${outcome.items} certas`)).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: `Você ganhou ${uiXp} XP.` }),
    ).toBeAttached({ timeout: 30_000 });

    await page.getByRole("button", { name: "Ver resultado da etapa" }).click();
    await expect(page).toHaveURL(new RegExp(`/estudar/etapa/${stageId}/resultado$`));
    await expect(page.getByRole("heading", { level: 1, name: "Etapa 1 concluída!" })).toBeVisible();
    xpTotal += uiXp;
    await expect(page.getByRole("status").filter({ hasText: "Etapa 1 concluída." })).toHaveText(
      `Etapa 1 concluída. Você ganhou ${xpTotal} XP. Sequência de 1 dia.`,
    );
    // Fila de celebrações (estudar.md › Resultado da etapa): depois da etapa, a conquista first-lesson
    // (gamificacao.md §10) num Dialog; nada avança sozinho, "Continuar" fecha.
    const celebration = page.getByRole("dialog").filter({ hasText: "Primeira lição" });
    await expect(celebration).toBeVisible();
    await celebration.getByRole("button", { name: "Continuar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Próxima etapa" })).toBeVisible();

    // API: XP total e sequência (gamificacao.md §4 e §6).
    const stats = await student.client
      .from("user_stats")
      .select("xp_total, stages_completed")
      .single();
    expect(stats.error).toBeNull();
    expect(stats.data).toMatchObject({ xp_total: xpTotal, stages_completed: 1 });
    const home = await rpc<Home>(student.client, "get_home_summary");
    expect(home.streak).toMatchObject({ current: 1, longest: 1, played_today: true });

    // UI: Perfil mostra XP e sequência; Estudar mostra a etapa concluída e a 2ª liberada; Início aponta a Etapa 2.
    await page.goto("/perfil");
    await expect(page.getByText(`Nível 1 · ${xpTotal} XP`)).toBeVisible();
    await expect(page.getByRole("list", { name: "Estatísticas" })).toContainText(
      /1\s*,?\s*dias seguidos/,
    );
    await page.goto("/estudar");
    await expect(page.getByRole("link", { name: "Etapa 1 do Nível 1, concluída" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Etapa 2 do Nível 1, disponível/ })).toBeVisible();
    await page.goto("/inicio");
    await expect(page.getByRole("region", { name: "Continuar: Nível 1 · Etapa 2" })).toBeVisible();
  });
});

test.describe("estudo: regras de XP pela API", () => {
  test("partida falhada (wrong = 5): 0 XP, sequência e etapa inalteradas", async ({ accounts }) => {
    test.setTimeout(90_000);
    const student = await accounts.student({ label: "Falha" });
    const { gameTypes } = await loadCatalog(student.client);
    const [first] = await orderedStages(student.client);
    const content = await stageContent(student.client, first!.id);
    const game = gameTypes.get(content.suggested_games[0]!)!;

    const failed = await playViaApi(student.client, {
      stageId: first!.id,
      game,
      words: content.words,
      wrong: 5,
    });
    expect(failed.result.status).toBe("failed");
    expect(failed.result.xp_awarded).toBe(0);
    expect(failed.result.xp_total).toBe(0);
    expect(failed.result.streak.extended).toBe(false);
    expect(failed.result.stage?.games_completed ?? 0).toBe(0);
    const home = await rpc<Home>(student.client, "get_home_summary");
    expect(home.streak.current).toBe(0);
  });
});
