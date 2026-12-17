import { test, expect } from "@playwright/test";
import { login, passMfa, serviceClient, SUPABASE_URL, USERS, TINY_PNG } from "./helpers";

test.skip(
  process.env.NEXT_PUBLIC_SHOPPING_ENABLED !== "true" ||
    !["localhost", "127.0.0.1"].includes(new URL(SUPABASE_URL).hostname),
  "Somente Supabase local com Shopping",
);
test("empresa prepara catálogo, aguarda aprovação e inicia campanha", async ({ page, browser }) => {
  const db = serviceClient();
  const { data: existing, error } = await db
    .from("businesses")
    .select("id")
    .eq("owner_id", USERS.fan.id)
    .maybeSingle();
  if (error) throw error;
  test.skip(!!existing, "Preservar a empresa local que já usa o fã do seed");
  await login(page, USERS.fan.email);
  await page.goto("/empresa");
  const fields = {
    contact: "Teste local",
    legal: "Violeta Demonstração",
    cnpj: "11222333000181",
    name: "Violeta",
    slug: "violeta-demo",
    phone: "5511999999999",
    site: "https://example.com",
  };
  for (const [key, value] of Object.entries(fields))
    await page.locator('[name="' + key + '"]').fill(value);
  await page
    .locator('[name="document"]')
    .setInputFiles({ name: "demo.png", mimeType: "image/png", buffer: TINY_PNG });
  for (const key of ["terms", "storefront"]) await page.locator('[name="' + key + '"]').check();
  await page.getByRole("button", { name: "Enviar para verificação" }).click();
  await expect(page.getByText(/Empresa · Em análise/)).toBeVisible();
  const { data: b } = await db
    .from("businesses")
    .select("id,document")
    .eq("owner_id", USERS.fan.id)
    .single()
    .throwOnError();
  const visitor = await browser.newPage();
  await visitor
    .context()
    .addCookies([{ name: "sf_maior18", value: "1", domain: "localhost", path: "/" }]);
  try {
    const { count } = await db
      .from("ad_orders")
      .select("id", { count: "exact", head: true })
      .eq("business_id", b!.id)
      .throwOnError();
    expect(count).toBe(0);
    await visitor.goto("/lojas");
    await expect(visitor.getByText("Violeta", { exact: true })).toHaveCount(0);
    await page.goto("/empresa/produtos");
    const form = page.locator("form").filter({ hasText: "Novo produto" });
    for (const [key, value] of Object.entries({
      title: "Coleção de teste",
      description: "Pronta entrega",
      price: "5990",
    }))
      await form.locator('[name="' + key + '"]').fill(value);
    await form.getByRole("button", { name: "Adicionar à vitrine" }).click();
    await expect(page.getByText("Coleção de teste")).toBeVisible();
    const admin = await browser.newPage();
    try {
      await login(admin, USERS.admin.email);
      await passMfa(admin);
      await admin.goto("/super-admin/publicidade");
      const info = admin.locator("details").filter({ hasText: "Violeta Demonstração" });
      await info.locator("summary").click();
      await info.getByLabel("Decisão").selectOption("approved");
      await info.getByRole("button", { name: "Registrar decisão" }).click();
      await expect(info.locator("summary")).toContainText("Aprovado");
    } finally {
      await admin.close();
    }
    await visitor.goto("/lojas/violeta-demo");
    await expect(visitor.getByText(/Coleção de teste/)).toBeVisible();
    await page.getByText("Impulsionar").click();
    await expect(page).toHaveURL(/campanhas\/nova\?produto=/);
    await expect(page.getByLabel("Título A", { exact: true })).toHaveValue("Coleção de teste");
    await page.getByRole("button", { name: "Enviar para análise" }).click();
    await expect(page).toHaveURL(/campanhas\?ok/);
    await expect(page.getByText("Em análise", { exact: true })).toBeVisible();
    if (process.env.ADS_ENABLED === "true") {
      // Exercise the local settlement path without contacting the payment processor.
      const { data: c } = await db
        .from("ad_campaigns")
        .update({ status: "approved" })
        .eq("business_id", b!.id)
        .select("id,slot")
        .single()
        .throwOnError();
      if (process.env.ADS_BILLING_ENABLED !== "true") {
        await page.reload();
        await page.getByRole("button", { name: "Reservar gratuitamente" }).click();
        await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
        const { data } = await db.from("ad_orders").select().eq("campaign_id", c!.id).single();
        expect(data).toMatchObject({
          method: "free",
          status: "paid",
          amount: 0,
          credit: 0,
          charge: null,
        });
      } else {
        const { data: order } = await db
          .rpc("ad_book", {
            bid: b!.id,
            placement: c!.slot,
            campaign: c!.id,
            pay: "pix",
          })
          .throwOnError();
        await db
          .rpc("ad_settle", {
            ref: order.id,
            payment: "e2e-" + order.id,
            sub: null,
            gross: order.amount,
            result: "paid",
          })
          .throwOnError();
      }
      await visitor.goto("/lojas");
      const ad = visitor.getByText(/Patrocinado · Violeta/);
      await ad.scrollIntoViewIfNeeded();
      await expect(ad).toBeVisible();
      await expect
        .poll(async () => {
          const { count } = await db
            .from("ad_events")
            .select("id", { count: "exact", head: true })
            .eq("target", c!.id)
            .eq("kind", "view");
          return count;
        })
        .toBe(1);
      await page.reload();
      await page.getByRole("button", { name: "Pausar" }).click();
      await expect(page.getByRole("button", { name: "Retomar" })).toBeVisible();
      await visitor.reload();
      await expect(ad).toHaveCount(0);
    }
    await page.goto("/empresa/relatorios");
    await expect(page.getByText("Exportar CSV ↓")).toBeVisible();
  } finally {
    await visitor.close();
    for (const table of ["ad_events", "ad_log", "ad_orders", "ad_campaigns", "shop_items"])
      await db.from(table).delete().eq("business_id", b!.id).throwOnError();
    await db.from("businesses").delete().eq("id", b!.id).throwOnError();
    await db.storage.from("business-private").remove([b!.document]);
  }
});
