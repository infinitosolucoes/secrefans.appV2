import { expect, test } from "@playwright/test";

test.describe("aviso +18", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("a página institucional abre sem confirmar a idade", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: "Plataforma para criadores e fãs" }),
    ).toBeVisible();
    await expect(page.locator('img[src*="/brand/hero/"]')).toHaveCount(0);

    await page.getByRole("link", { name: "Explorar criadores" }).click();
    await expect(page).toHaveURL(/\/aviso-18\?next=%2Fdescobrir/);
  });

  test("o guia é público e o cadastro continua atrás do aviso", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Guia de cadastro e primeira publicação" }).click();
    await expect(page).toHaveURL(/\/como-comecar$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Como criar conta e publicar no SecretFans" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Criar conta de criador" }).click();
    await expect(page).toHaveURL(/\/aviso-18\?next=%2Fcriar-conta%3Fperfil%3Dcriador/);
  });

  test("visitante novo vê o aviso e volta para a página pedida", async ({ page }) => {
    await page.goto("/descobrir");
    await expect(page).toHaveURL(/\/aviso-18\?next=%2Fdescobrir/);
    await expect(
      page.getByRole("heading", { name: "Conteúdo para maiores de 18 anos" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Tenho 18 anos ou mais" }).click();
    await page.waitForURL("**/descobrir");

    // A confirmação fica lembrada.
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Criar Conta Grátis/i }).first()).toBeVisible();
  });

  test("termos continuam acessíveis sem confirmar", async ({ page }) => {
    await page.goto("/termos");
    await expect(page).toHaveURL(/\/termos$/);
  });

  test("next externo é ignorado", async ({ page }) => {
    await page.goto("/aviso-18?next=//evil.example");
    await page.getByRole("button", { name: "Tenho 18 anos ou mais" }).click();
    await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/$/);
  });
});
