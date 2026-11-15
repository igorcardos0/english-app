import type { Page } from "@playwright/test";

import {
  expectVisibleFocus,
  focusedName,
  GAME_NAMES,
  loadCatalog,
  orderedStages,
  playGame,
  slugOf,
  stageContent,
} from "./fixtures/games";
import { expect, test } from "./fixtures/test";

/**
 * RNF-09 (WCAG 2.1.1 e 2.4.7): 3 jogos jogados do começo ao fim só com teclado, no modo livre (hub Jogos), seguindo a
 * seção Interação/Teclado de docs/design/ux/jogos/{quick-quiz,hangman,match-pairs}.md e do motor (jogos/README.md):
 *  - Tab a partir do topo: "Pular para o conteúdo" primeiro, foco visível em cada parada, Enter em "Jogar";
 *  - intro: o foco vai para "Começar" e Enter começa;
 *  - Esc pausa (foco preso no Dialog "Pausado", Tab e Shift+Tab não saem dele) e Esc de novo retoma;
 *  - Quiz: Tab do enunciado para as opções, setas ↑/↓, Espaço/Enter; após erro, o foco vai para "Próxima";
 *  - Forca: letras digitadas com o foco no tabuleiro;
 *  - Ligar pares: grade com roving tabindex (setas), Espaço seleciona a palavra, Enter liga a tradução.
 */

/**
 * Tab até o alvo, conferindo o foco visível em cada parada da página. Uma parada no `<body>` é a interface do navegador
 * (o Tab saiu do documento e volta no próximo) e entra na ordem como "navegador". Devolve a ordem.
 */
async function tabUntil(page: Page, target: string | RegExp, max = 30): Promise<string[]> {
  const order: string[] = [];
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement === document.body)) {
      order.push("navegador");
      continue;
    }
    const name = await focusedName(page);
    order.push(name);
    await expectVisibleFocus(page);
    if (typeof target === "string" ? name === target : target.test(name)) return order;
  }
  throw new Error(`"${String(target)}" não recebeu foco em ${max} Tabs: ${order.join(" → ")}`);
}

/**
 * Esc pausa e o foco fica no Dialog "Pausado". O Dialog é um `<dialog>` modal nativo: o resto da página fica inerte, e
 * depois do último botão o Tab sai para a interface do navegador (no headless, `document.body`), como no Chrome e no
 * Safari reais, antes de voltar ao Dialog. O teste confere que o foco NUNCA cai num elemento da página por trás e que
 * cada botão do Dialog é alcançado com foco visível. Esc retoma.
 */
async function checkPauseByKeyboard(page: Page) {
  await page.keyboard.press("Escape");
  const pause = page.getByRole("dialog", { name: "Pausado" });
  await expect(pause).toBeVisible();
  await expect(pause.getByRole("button", { name: "Continuar" })).toBeFocused();
  const where = () =>
    pause.evaluate((dialog) => {
      const el = document.activeElement;
      if (!el || el === document.body) return "navegador";
      return dialog.contains(el) ? "dialog" : `fora: ${el.tagName} ${el.textContent?.slice(0, 30)}`;
    });
  const reached = new Set<string>();
  for (const key of ["Tab", "Tab", "Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    const place = await where();
    expect(["dialog", "navegador"], `${key}: foco não vai para a página por trás`).toContain(place);
    const name = await focusedName(page);
    if (place === "dialog" && name !== "Pausado") {
      await expectVisibleFocus(page);
      reached.add(name);
    }
  }
  for (const name of ["Continuar", "Reiniciar", "Reportar erro no conteúdo", "Sair do jogo"]) {
    expect(reached, `Tab alcança "${name}" no Dialog de pausa`).toContain(name);
  }
  await page.keyboard.press("Escape");
  await expect(pause).toBeHidden();
}

const KEYBOARD_GAMES = [
  { code: "quick_quiz", wrongAt: [2] },
  { code: "hangman", wrongAt: [] },
  { code: "match_pairs", wrongAt: [] },
] as const;

test.describe("teclado: jogos do começo ao fim só com teclado @a11y", () => {
  for (const { code, wrongAt } of KEYBOARD_GAMES) {
    test(`${GAME_NAMES[code]} só com teclado`, async ({ page, accounts, signIn, browserName }) => {
      test.setTimeout(120_000);
      const student = await accounts.student({ label: "Teclado" });
      await signIn(student);
      const { gameTypes } = await loadCatalog(student.client);
      const [first] = await orderedStages(student.client);
      const content = await stageContent(student.client, first!.id);

      const playPath = `/jogos/${slugOf(code)}/jogar?etapa=${first!.id}`;
      let startedAt = Date.now();
      if (browserName === "webkit") {
        // Motivo técnico: o WebKit, como o Safari com "Realçar cada item com Tab" desligado (o padrão), só leva o Tab a
        // campos e botões, nunca a links. O hub (links "Pular para o conteúdo", "Voltar" e "Jogar") é conferido no
        // Chromium; aqui a partida abre pela URL e todo o resto (intro, pausa, partida, resultado) segue só com teclado.
        await page.goto(playPath);
      } else {
        // Hub do jogo (escolher etapa): a 1ª parada do Tab é o link de pular; segue até "Jogar".
        await page.goto(`/jogos/${slugOf(code)}`);
        await expect(page.getByRole("heading", { level: 1, name: GAME_NAMES[code] })).toBeVisible();
        // O conteúdo do main chega por streaming depois do cabeçalho: espera o botão de jogar existir.
        await expect(page.getByRole("link", { name: "Jogar" })).toBeVisible();
        const order = await tabUntil(page, "Jogar");
        expect(order[0], "1ª parada do Tab").toBe("Pular para o conteúdo");
        expect(order, "a etapa liberada vem antes de Jogar").toContainEqual(
          expect.stringMatching(/Etapa 1/),
        );
        startedAt = Date.now();
        await page.keyboard.press("Enter");
      }
      await expect(page).toHaveURL(
        new RegExp(`/jogos/${slugOf(code)}/jogar\\?etapa=${first!.id}$`),
      );

      const outcome = await playGame(page, {
        game: gameTypes.get(code)!,
        words: content.words,
        startedAt,
        input: "keyboard",
        wrongAt,
        beforePlay: () => checkPauseByKeyboard(page),
      });
      expect(outcome.wrong).toBe(wrongAt.length);

      // ResultPanel: foco no h1 (README › ResultPanel › Acessibilidade).
      const heading = page.getByRole("heading", {
        level: 1,
        name: /^Partida (concluída|perfeita)!$/,
      });
      await expect(
        page.getByRole("status").filter({ hasText: /Você ganhou \d+ XP\./ }),
      ).toBeAttached({ timeout: 30_000 });
      if (wrongAt.length === 0) {
        // 1ª partida perfeita do aluno → conquista "Rodada perfeita" na fila de celebrações: o Dialog abre com o foco
        // em "Continuar" (data-autofocus) e Enter fecha. Para onde o foco volta depois é o QA-E2E-03 (teste abaixo).
        const celebration = page.getByRole("dialog").filter({ hasText: "Rodada perfeita" });
        await expect(celebration.getByRole("button", { name: "Continuar" })).toBeFocused();
        await expectVisibleFocus(page);
        await page.keyboard.press("Enter");
        await expect(celebration).toBeHidden();
      } else {
        await expect(heading).toBeFocused();
      }
      await expect(heading).toBeVisible();
      await tabUntil(page, "Jogar de novo");
      await page.keyboard.press("Tab");
      expect(await focusedName(page)).toBe("Escolher outro jogo");
      await expectVisibleFocus(page);
      await page.keyboard.press("Shift+Tab");
      expect(await focusedName(page)).toBe("Jogar de novo");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/jogos$/);
    });
  }
});

test("ResultPanel: ao fechar a fila de celebrações, o foco volta ao h1 do painel @a11y", async ({
  page,
  accounts,
  signIn,
}) => {
  // QA-E2E-03: ao fim da fila de celebrações o foco volta ao h1 do painel (jogos/README.md › ResultPanel), nunca ao <body>.
  test.setTimeout(90_000);
  const student = await accounts.student({ label: "Foco" });
  await signIn(student);
  const { gameTypes } = await loadCatalog(student.client);
  const [first] = await orderedStages(student.client);
  const content = await stageContent(student.client, first!.id);
  const startedAt = Date.now();
  await page.goto(`/jogos/hangman/jogar?etapa=${first!.id}`);
  await playGame(page, { game: gameTypes.get("hangman")!, words: content.words, startedAt });
  const celebration = page.getByRole("dialog").filter({ hasText: "Rodada perfeita" });
  await expect(celebration.getByRole("button", { name: "Continuar" })).toBeFocused({
    timeout: 30_000,
  });
  await page.keyboard.press("Enter");
  await expect(celebration).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Partida perfeita!" })).toBeFocused({
    timeout: 5_000,
  });
});
