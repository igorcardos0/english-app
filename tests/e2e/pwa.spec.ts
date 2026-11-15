import { expect, test } from "./fixtures/test";

/**
 * Fluxo crítico 6 do PLANO §13 — página offline (RF-22; docs/design/ux/pwa.md; docs/frontend/rotas.md › /sw.js):
 * o service worker pré-carrega /offline no install; sem rede, uma navegação recebe essa página (o mascote + "Tentar de
 * novo"). Não precisa de conta.
 */
test("/offline responde 200 e mostra a página do mascote", async ({ page }) => {
  const response = await page.goto("/offline");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Sem internet · BitEnglish");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sem internet por aqui" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("sem rede: com o service worker instalado, a navegação mostra /offline com o mascote", async ({
  page,
  context,
}) => {
  await page.goto("/");
  // Estado, não tempo: o SW ativo e controlando a página (clients.claim no activate) com /offline já no cache.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), {
          once: true,
        }),
      );
    }
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const names = await caches.keys();
        for (const name of names) {
          if (await (await caches.open(name)).match("/offline")) return true;
        }
        return false;
      }),
    )
    .toBe(true);

  await context.setOffline(true);
  try {
    await page.goto("/termos");
    await expect(
      page.getByRole("heading", { level: 1, name: "Sem internet por aqui" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "O BitEnglish precisa de conexão para carregar suas etapas e salvar seu progresso.",
      ),
    ).toBeVisible();
    // O mascote é a única ilustração da página (SVG decorativo, aria-hidden: o texto já explica).
    await expect(page.getByRole("main").locator("svg[aria-hidden='true']")).toHaveCount(1);
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Ainda sem conexão. Confira o Wi-Fi ou os dados móveis.",
    );
  } finally {
    await context.setOffline(false);
  }
});
