import { expect, test } from "@playwright/test";

test("home page renders the placeholder", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("BitEnglish");
  await expect(page.getByRole("heading", { level: 1, name: "BitEnglish" })).toBeVisible();
});
