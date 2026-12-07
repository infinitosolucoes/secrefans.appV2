import { expect, test } from "@playwright/test";
import { PAID_FEATURES_ENABLED } from "../../src/lib/launch";
import { login, serviceClient, USERS } from "./helpers";

test.skip(PAID_FEATURES_ENABLED, "Verifica a edição gratuita do lançamento.");

test("a versão gratuita esconde compras e mantém perfil e cadastro acessíveis", async ({
  page,
}) => {
  test.slow();
  const { error } = await serviceClient()
    .from("user_roles")
    .upsert(
      { user_id: USERS.creator.id, role: "creator" },
      { onConflict: "user_id,role", ignoreDuplicates: true },
    );
  if (error) throw new Error(error.message);

  await page.goto("/checkout?tipo=mimo", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/descobrir$/);
  await expect(page.getByText("Conteúdo premium", { exact: true })).toHaveCount(0);

  await page.goto("/criador_teste", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Criador Teste" })).toBeVisible();
  await expect(page.getByText("Enviar mimo", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pacotes", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mensagem", exact: true })).toBeVisible();

  await page.goto("/criar-conta", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Você já pode usar o SecretFans de graça")).toBeVisible();
  await expect(
    page.getByText(/Assinaturas, compras de conteúdo e mimos ainda não estão disponíveis/),
  ).toBeVisible();
  await expect(page.getByText(/Essas opções chegam em breve/)).toBeVisible();
  await expect(page.getByText("Acompanhar criadores", { exact: true })).toBeVisible();

  await login(page, USERS.fan.email);
  await page.goto("/inicio", { waitUntil: "domcontentloaded" });
  const banner = page.getByRole("region", { name: "Você já pode usar o SecretFans de graça" });
  await expect(banner).toBeVisible();
  await expect(banner.getByText(/mimos ainda não estão disponíveis/)).toBeVisible();
});
