import { expect, test } from "@playwright/test";
import { login, serviceClient, USERS } from "./helpers";

test("o tema muda sem recarregar, persiste e já vem no HTML da próxima visita", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "neon");

  await page.locator('summary[aria-label="Tema"]').click();
  await page.getByRole("button", { name: "Claro" }).click();
  await expect(html).toHaveAttribute("data-theme", "claro");
  await expect(html).toHaveCSS("color-scheme", "light");
  await expect(page.getByRole("heading", { name: /Seu conteúdo. Seus fãs./ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );

  const themeCookie = (await context.cookies()).find((cookie) => cookie.name === "sf_theme");
  expect(themeCookie).toMatchObject({ value: "claro", path: "/", httpOnly: true });
  const response = await page.reload();
  expect(await response?.text()).toMatch(/<html[^>]+data-theme="claro"/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#ffffff");

  await context.addCookies([{ name: "sf_maior18", value: "1", url: page.url() }]);
  await page.getByRole("link", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Claro" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Neon" }).click();
  await expect(html).toHaveAttribute("data-theme", "neon");
  await expect(html).toHaveCSS("color-scheme", "dark");
});

test("um cookie de tema inválido usa Neon", async ({ request }) => {
  const response = await request.get("/", { headers: { cookie: "sf_theme=light" } });
  expect(await response.text()).toMatch(/<html[^>]+data-theme="neon"/);
});

for (const role of ["fan", "creator"] as const) {
  test(`o seletor fica no menu da conta de ${role}`, async ({ page }) => {
    if (role === "creator") {
      const { error } = await serviceClient()
        .from("user_roles")
        .upsert({ user_id: USERS.creator.id, role }, { ignoreDuplicates: true });
      if (error) throw error;
    }
    await login(page, USERS[role].email);
    await page.goto("/inicio");
    await page.getByLabel("Menu da conta").click();
    await page.getByRole("button", { name: "Claro" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "claro");
    await expect(page.getByRole("heading", { name: "Feed" })).toBeAttached();
  });
}
