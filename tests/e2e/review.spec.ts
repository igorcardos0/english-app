import { makeWordsDue, productDay, wordProgress } from "./fixtures/data";
import { loadCatalog, orderedStages, playGame, playViaApi, stageContent } from "./fixtures/games";
import { rpc, sql } from "./fixtures/supabase";
import { expect, test } from "./fixtures/test";

/**
 * Fluxo crítico 4 — revisão espaçada (RF-07, docs/design/ux/estudar.md › Revisão; gamificacao.md §8 Leitner).
 * Preparo: 1 partida pela API grava as palavras na caixa 1 (L-01). Não há RPC para "vencer" uma palavra, então o
 * fixture põe as palavras do aluno de teste na caixa 2 com revisão para hoje pelo `psql` do contêiner local.
 * A sessão de revisão é jogada pela UI (Quiz relâmpago) com 1 erro de propósito:
 *  - acerto de palavra vencida na caixa 2 → caixa 3, próxima revisão D + 4, `learned_at` gravado (L-03);
 *  - erro → caixa 1, próxima revisão D + 1 (L-05).
 */
test("revisão: palavras vencidas → sessão pela UI → caixas Leitner avançam (e a errada volta)", async ({
  page,
  accounts,
  signIn,
}) => {
  test.setTimeout(120_000);
  const student = await accounts.student({ label: "Revisa" });
  const { gameTypes } = await loadCatalog(student.client);
  const [first] = await orderedStages(student.client);
  const content = await stageContent(student.client, first!.id);
  const quiz = gameTypes.get("quick_quiz")!;
  await playViaApi(student.client, { stageId: first!.id, game: quiz, words: content.words });

  const seen = await wordProgress(student);
  expect(seen.length, "palavras vistas na partida").toBe(quiz.min_items);
  expect(
    seen.every((w) => w.box === 1 && w.next_review_date === productDay(1)),
    "L-01",
  ).toBe(true);
  const due = makeWordsDue(student.id, 2);
  expect(due).toBe(seen.length);
  const dueRpc = await rpc<{ word_id: string }[]>(student.client, "due_reviews", { p_limit: 10 });
  expect(dueRpc).toHaveLength(due);

  await signIn(student);
  await page.goto("/revisao");
  await expect(page.getByRole("heading", { level: 1, name: "Revisão" })).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: `${due} palavras para revisar` }),
  ).toBeVisible();
  await expect(page.getByRole("radio", { name: "Quiz relâmpago" })).toBeChecked();
  // Ligar pares só com ≥ 4 vencidas (estudar.md › Fluxo): aqui há 5.
  await expect(page.getByRole("radio", { name: "Ligar pares" })).toBeEnabled();
  const startedAt = Date.now();
  await page.getByRole("link", { name: `Revisar agora (${due} palavras)` }).click();
  await expect(page).toHaveURL(/\/revisao\/jogar\?jogo=quick-quiz$/);

  const outcome = await playGame(page, {
    game: quiz,
    words: content.words,
    startedAt,
    wrongAt: [0],
  });
  expect(outcome).toEqual({ items: due, wrong: 1 });
  await expect(page.getByRole("heading", { level: 1, name: "Revisão feita!" })).toBeVisible();
  await expect(page.getByText(`${due - 1} de ${due} certas`)).toBeVisible();
  await expect(page.getByText("As que você errou voltam amanhã.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /Você ganhou \d+ XP\./ })).toBeAttached({
    timeout: 30_000,
  });

  // Leitner no banco (gamificacao.md §8).
  await expect
    .poll(async () => (await wordProgress(student)).map((w) => w.box).sort())
    .toEqual([1, ...Array<number>(due - 1).fill(3)]);
  const after = await wordProgress(student);
  const wrong = after.filter((w) => w.box === 1);
  const right = after.filter((w) => w.box === 3);
  expect(wrong.map((w) => w.next_review_date)).toEqual([productDay(1)]);
  expect(new Set(right.map((w) => w.next_review_date))).toEqual(new Set([productDay(4)]));
  // Caixa ≥ 3 = aprendida (learned_at na 1ª vez; words_learned conta).
  expect(
    sql(
      `select count(*) from public.word_progress where user_id = '${student.id}' and learned_at is not null`,
    ),
  ).toBe(String(due - 1));

  // Nada mais vencido hoje: a tela volta ao vazio positivo.
  await page.getByRole("button", { name: "Voltar para Estudar" }).click();
  await expect(page).toHaveURL(/\/estudar$/);
  await page.goto("/revisao");
  await expect(page.getByRole("heading", { level: 2, name: "Você está em dia!" })).toBeVisible();
});
