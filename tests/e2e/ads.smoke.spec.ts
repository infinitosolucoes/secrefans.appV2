import { test, expect } from "@playwright/test";
test.skip(process.env.NEXT_PUBLIC_SHOPPING_ENABLED !== "true", "Shopping desligado");
test("cadastro empresarial, shopping e simulador", async ({ page }) => {
  await page.goto("/criar-conta?perfil=empresa");
  await expect(page.locator('input[value="business"]')).toBeChecked();
  await page.goto("/lojas");
  await expect(page.getByRole("heading", { name: "SecretFans Shopping" })).toBeVisible();
  await page.getByRole("link", { name: "Anuncie aqui" }).first().click();
  const free = process.env.ADS_BILLING_ENABLED !== "true";
  await expect(page.getByText(free ? "Consulte as vagas" : "Simule seu investimento")).toBeVisible();
  await page.locator('select[name="slot"]').selectOption("feed");
  await page.locator('select[name="days"]').selectOption("30");
  if (free) {
    await expect(page.getByText("Anúncio gratuito")).toBeVisible();
    await expect(page.getByText(/449,00/)).toHaveCount(0);
  } else await expect(page.getByText(/449,00/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.goto("/empresa");
  await expect(page).toHaveURL(/entrar/);
});
