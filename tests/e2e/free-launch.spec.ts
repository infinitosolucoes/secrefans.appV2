import { expect, test } from "@playwright/test";
import { PAID_FEATURES_ENABLED } from "../../src/lib/launch";

test.skip(PAID_FEATURES_ENABLED, "Verifica a edição gratuita do lançamento.");

test("a versão gratuita esconde compras e mantém perfil e cadastro acessíveis", async ({
  page,
}) => {
  test.slow();
  await page.goto("/checkout?tipo=mimo", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/descobrir$/);
  await expect(page.getByText("Conteúdo premium", { exact: true })).toHaveCount(0);

  await page.goto("/criador_teste", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Enviar mimo", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pacotes", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mensagem", exact: true })).toBeVisible();

  await page.goto("/criar-conta", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Acompanhar criadores", { exact: true })).toBeVisible();
});
