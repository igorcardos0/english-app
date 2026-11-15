import { expect, test } from "./fixtures/test";

/**
 * Landing (RF-01, docs/design/ux/landing.md): título, h1 do hero, CTA "Começar grátis" → /cadastrar e rodapé com
 * Termos e Privacidade. Não precisa do Supabase.
 */
test("landing: título, hero, CTA Começar grátis e links legais", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);

  await expect(page).toHaveTitle("BitEnglish · Inglês de verdade, um bit por dia");
  await expect(
    page.getByRole("heading", { level: 1, name: "Inglês de verdade, um bit por dia." }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Como funciona" })).toBeAttached();

  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Termos de uso" })).toHaveAttribute(
    "href",
    "/termos",
  );
  await expect(footer.getByRole("link", { name: "Política de privacidade" })).toHaveAttribute(
    "href",
    "/privacidade",
  );

  // O CTA do hero é o primeiro "Começar grátis" da página (há outro no CTA final).
  const cta = page.getByRole("link", { name: "Começar grátis" }).first();
  await expect(cta).toBeVisible();
  await cta.click();
  await expect(page).toHaveURL(/\/cadastrar$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Crie sua conta grátis" }),
  ).toBeVisible();
});

test("landing: Termos e Privacidade abrem pelo rodapé", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Termos de uso" }).click();
  await expect(page).toHaveURL(/\/termos$/);
  await expect(page.getByRole("heading", { level: 1, name: /Termos de uso/ })).toBeVisible();
  await page.goto("/");
  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Política de privacidade" })
    .click();
  await expect(page).toHaveURL(/\/privacidade$/);
  await expect(
    page.getByRole("heading", { level: 1, name: /Política de privacidade/ }),
  ).toBeVisible();
});
