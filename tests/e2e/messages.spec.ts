import { expect, test } from "@playwright/test";
import { login, serviceClient, TINY_PNG, USERS } from "./helpers";
import type { Page } from "@playwright/test";

/**
 * S6: fã abre conversa e manda mensagem; criador responde com mensagem paga (foto);
 * fã desbloqueia pelo checkout (pagamento simulado) e vê a foto; criador envia em massa.
 */
test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const db = serviceClient();
  // Estado limpo (somente banco local).
  const { data: convs } = await db
    .from("conversations")
    .select("id")
    .eq("creator_id", USERS.creator.id)
    .eq("fan_id", USERS.fan.id);
  const convIds = (convs ?? []).map((c) => c.id);
  const { data: orders } = await db
    .from("orders")
    .select("id")
    .eq("buyer_id", USERS.fan.id)
    .eq("kind", "message");
  const orderIds = (orders ?? []).map((o) => o.id);
  if (orderIds.length) {
    const { data: entries } = await db.from("ledger_entries").select("id").in("order_id", orderIds);
    const entryIds = (entries ?? []).map((e) => e.id);
    if (entryIds.length) {
      await db.from("ledger_lines").delete().in("entry_id", entryIds);
      await db.from("ledger_entries").delete().in("id", entryIds);
    }
    await db.from("entitlements").delete().in("order_id", orderIds);
    await db.from("orders").delete().in("id", orderIds);
  }
  if (convIds.length) await db.from("conversations").delete().in("id", convIds);
  await db.from("message_broadcasts").delete().eq("creator_id", USERS.creator.id);
  await db.from("notifications").delete().in("user_id", [USERS.creator.id, USERS.fan.id]);

  await db
    .from("user_roles")
    .upsert(
      { user_id: USERS.creator.id, role: "creator" },
      { onConflict: "user_id,role", ignoreDuplicates: true },
    );
  const { data: rule } = await db.from("commission_rules").select("id").eq("version", 1).single();
  await db
    .from("creator_commission_acceptances")
    .upsert({ creator_id: USERS.creator.id, rule_id: rule!.id }, { ignoreDuplicates: true });
  const { error } = await db
    .from("profiles")
    .update({ dm_policy: "everyone" })
    .eq("id", USERS.creator.id);
  if (error) throw new Error(`preparação falhou: ${error.message}`);
  // Assinatura ativa (para a mensagem em massa).
  await db.from("subscriptions").upsert(
    {
      fan_id: USERS.fan.id,
      creator_id: USERS.creator.id,
      price_cents: 2990,
      status: "active",
      current_period_end: new Date(Date.now() + 20 * 86400_000).toISOString(),
    },
    { onConflict: "fan_id,creator_id" },
  );
});

test("fã envia e acompanha entrega e leitura em tempo real", async ({ page, browser }) => {
  test.setTimeout(330000);
  await login(page, USERS.fan.email);
  await page.goto("/criador_teste");
  await page.getByRole("button", { name: "Mensagem" }).click();
  await page.waitForURL(/\/mensagens\/[0-9a-f-]{36}$/);
  await page.getByRole("textbox", { name: "Mensagem" }).fill("Oi! Adoro seu conteúdo");
  await page.getByRole("button", { name: "Inserir emoji" }).click();
  await page.getByRole("button", { name: "Emoji 🔥" }).click();
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(
    page.getByRole("list", { name: "Mensagens da conversa" }).getByText("Oi! Adoro seu conteúdo🔥"),
  ).toBeVisible();
  const chat = page.getByRole("list", { name: "Mensagens da conversa" });
  await expect(chat.getByLabel("Enviada")).toBeVisible();
  const creator = await browser.newPage();
  try {
    await login(creator, USERS.creator.email);
    await creator.goto("/mensagens");
    await expect(creator.getByLabel(/não lidas/).first()).toBeVisible();
    await expect(chat.getByLabel("Entregue")).toBeVisible({ timeout: 15000 });
    const online = page.getByText("Online", { exact: true });
    await expect(online).toBeVisible({ timeout: 25000 });
    await expect(
      creator.getByRole("navigation", { name: "Conversas" }).getByLabel("Online"),
    ).toBeVisible({ timeout: 25000 });
    const toggle = creator.getByRole("switch", { name: "Mostrar quando estou online" });
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect(online).toBeHidden({ timeout: 25000 });
    await expect(page.getByText(/^Visto por último/)).toHaveCount(0);
    await toggle.click();
    await expect(online).toBeVisible({ timeout: 25000 });
    await creator.addInitScript(() => {
      Object.defineProperty(document, "hasFocus", { configurable: true, value: () => false });
    });
    await creator.goto(page.url());
    await expect(creator.getByText("Online", { exact: true })).toBeVisible();
    await expect(creator.getByRole("list", { name: "Mensagens da conversa" })).toBeVisible();
    await expect(creator.getByLabel(/não lidas/).first()).toBeAttached();
    await creator.evaluate(() => {
      Object.defineProperty(document, "hasFocus", { configurable: true, value: () => true });
      window.dispatchEvent(new Event("focus"));
    });
    await expect(chat.getByLabel("Lida")).toBeVisible({ timeout: 15000 });
    await expect(chat.getByLabel("Lida")).toHaveClass(/text-green-/);
    await expect(chat.getByLabel("Lida").locator("svg")).toHaveClass(/lucide-check-check/);
    await page.reload();
    await expect(chat.getByLabel("Lida")).toBeVisible();
    await page.goto("/mensagens");
    await expect(
      page.getByRole("navigation", { name: "Conversas" }).getByLabel("Lida"),
    ).toBeVisible();
    const reply = creator.getByRole("list", { name: "Mensagens da conversa" });
    const typingInList = page.getByRole("navigation", { name: "Conversas" }).getByRole("status");
    await expect(page.getByRole("switch", { name: "Mostrar quando estou online" })).toBeEnabled();
    await creator.getByRole("textbox", { name: "Mensagem" }).fill("Obrigado pelo carinho!");
    await expect(typingInList).toHaveText("Digitando...");
    await expect(page.getByText("Obrigado pelo carinho!")).toHaveCount(0);
    await creator.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(typingInList).toHaveCount(0);
    await expect(reply.getByLabel("Entregue")).toBeVisible({ timeout: 15000 });
    await page.goto(creator.url());
    await page.bringToFront();
    await expect(reply.getByLabel("Lida")).toBeVisible({ timeout: 15000 });
    await expect(reply.getByLabel("Lida")).toHaveClass(/text-green-/);
    await expect(page.getByText("Online", { exact: true })).toBeVisible();
    await expect(chat.getByText("Obrigado pelo carinho!")).toBeVisible();
    const fanInput = page.getByRole("textbox", { name: "Mensagem" });
    const creatorInput = creator.getByRole("textbox", { name: "Mensagem" });
    const onCreator = creator.locator("section[aria-label='Conversa'] header").getByRole("status");
    const onFan = page.locator("section[aria-label='Conversa'] header").getByRole("status");
    await fanInput.fill("Rascunho privado");
    await expect(onCreator).toHaveText("Digitando...");
    await expect(onFan).toHaveCount(0);
    await expect(creator.getByText("Rascunho privado")).toHaveCount(0);
    await expect(onCreator).toHaveCount(0, { timeout: 6000 });
    await expect(creator.getByText("Online", { exact: true })).toBeVisible();
    await creatorInput.fill("Rascunho do criador");
    await expect(onFan).toHaveText("Digitando...");
    await creatorInput.clear();
    await expect(onFan).toHaveCount(0, { timeout: 2500 });
    await fanInput.fill("Mais uma mensagem");
    await expect(onCreator).toBeVisible();
    await fanInput.blur();
    await expect(onCreator).toHaveCount(0, { timeout: 2500 });
    const conversation = page.url();
    const offline = /^Visto por último (hoje|ontem) às \d{2}:\d{2}$/;
    await creator.goto("about:blank");
    await expect(page.getByText(offline)).toBeVisible({ timeout: 70000 });
    await expect(online).toHaveCount(0);
    await creator.goto(conversation);
    await expect(online).toBeVisible({ timeout: 25000 });
    await expect(page.getByText(offline)).toHaveCount(0);
    await page.goto("about:blank");
    await expect(creator.getByText(offline)).toBeVisible({ timeout: 70000 });
    await expect(creator.getByText("Online", { exact: true })).toHaveCount(0);
  } finally {
    await creator.close();
  }
});

test("criador responde com mensagem paga (foto)", async ({ page }) => {
  await login(page, USERS.creator.email);
  await page.goto("/mensagens");
  await page.getByRole("link", { name: /Obrigado pelo carinho/ }).click();
  await expect(page.getByText("Oi! Adoro seu conteúdo")).toBeVisible();
  await page.getByLabel("Anexar fotos ou vídeos").setInputFiles({
    name: "foto.png",
    mimeType: "image/png",
    buffer: TINY_PNG,
  });
  await page.getByRole("button", { name: "Cobrar para ver" }).click();
  await page.getByLabel(/Preço para desbloquear/).fill("9,90");
  await page.getByRole("textbox", { name: "Mensagem" }).fill("Exclusivo pra você");
  // Sem a declaração de direitos e consentimento a mídia não sai.
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByText(/marque a declaração de direitos/)).toBeVisible();
  await page.getByLabel(/Declaro que tenho os direitos/).check();
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByText("Mensagem paga · R$ 9,90")).toBeVisible();
});

test("fã desbloqueia a mensagem paga e vê a foto", async ({ page }) => {
  await login(page, USERS.fan.email);
  await page.goto("/mensagens");
  await page.getByRole("link", { name: /Mensagem paga/ }).click();
  await expect(page.getByAltText("Foto 1 da mensagem")).toHaveCount(0);
  await page.getByRole("link", { name: "Desbloquear por R$ 9,90" }).click();
  await expect(page.getByRole("heading", { name: "Finalizar compra" })).toBeVisible();
  await page.getByLabel(/política de compras/).check();
  await page.getByRole("button", { name: "Pagar R$ 9,90" }).click();
  await page.waitForURL(/\/pedido\//);
  await page.getByRole("button", { name: "Simular pagamento aprovado" }).click();
  await expect(page.getByText("Confirmado", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Ver mensagem" }).click();
  await expect(page.getByAltText("Foto 1 da mensagem")).toHaveAttribute(
    "src",
    /\/object\/sign\/post-media\//,
  );
});

test("criador envia mensagem em massa para assinantes", async ({ page }) => {
  await login(page, USERS.creator.email);
  await page.goto("/mensagens/massa");
  await page.getByRole("textbox", { name: "Mensagem" }).fill("Novidade para assinantes!");
  await page.getByRole("button", { name: "Enviar para assinantes" }).click();
  await expect(page.getByText("Enviada para 1 assinante.")).toBeVisible();
});

test("fã vê a mensagem paga na biblioteca", async ({ page }) => {
  await login(page, USERS.fan.email);
  await page.goto("/biblioteca?aba=ppv");
  await expect(page.getByRole("link", { name: "Ver mensagem" })).toBeVisible();
});

test("criador recebe notificações e vê a venda no extrato (com CSV)", async ({ page }) => {
  await login(page, USERS.creator.email);
  await page.goto("/notificacoes");
  await expect(page.getByText("Nova venda: R$ 9,90")).toBeVisible();
  await expect(page.getByText(/te mandou uma mensagem/).first()).toBeVisible();
  await page.getByRole("button", { name: "Marcar todas como lidas" }).click();
  await expect(page.getByRole("button", { name: "Marcar todas como lidas" })).toHaveCount(0);

  await page.goto("/estudio/extrato");
  const row = page.getByRole("row", { name: /Mensagem paga/ });
  await expect(row).toContainText("R$ 9,90");
  const csv = await page.request.get("/estudio/extrato/csv");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain("Mensagem paga;");
});

test.use({
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

test.describe("mensagens de voz", () => {
  test("grava, ouve, descarta e envia áudio nos dois sentidos", async ({
    page,
    browser,
    request,
  }) => {
    test.setTimeout(180000);
    await login(page, USERS.fan.email);
    await page.goto("/criador_teste");
    await page.getByRole("button", { name: "Mensagem", exact: true }).click();
    await page.waitForURL(/\/mensagens\/[0-9a-f-]{36}$/);
    const creator = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
    async function record(p: Page) {
      const checkIcon = async (name: string) => {
        const icon = button(p, name).locator("svg");
        await expect(icon).toBeVisible();
        expect((await icon.boundingBox())?.width).toBeGreaterThanOrEqual(16);
      };
      await checkIcon("Gravar áudio");
      await button(p, "Gravar áudio").click();
      await expect(p.getByRole("timer")).toContainText("0:01");
      await checkIcon("Parar gravação");
      await checkIcon("Descartar áudio");
      await button(p, "Parar gravação").click();
      await checkIcon("Enviar áudio");
      const preview = p.getByLabel("Ouvir antes de enviar");
      await expect(preview).toBeVisible();
      await preview.evaluate(async (el: HTMLAudioElement) => {
        el.muted = true;
        await el.play();
        el.pause();
      });
      expect(await preview.evaluate((el: HTMLAudioElement) => el.duration)).toBeGreaterThan(0.5);
    }
    try {
      await login(creator, USERS.creator.email);
      await creator.goto(page.url());
      await page.evaluate(() => {
        Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
          configurable: true,
          value: () => Promise.reject(new DOMException("Sem permissão", "NotAllowedError")),
        });
      });
      await button(page, "Gravar áudio").click();
      await expect(page.getByText(/Microfone bloqueado/)).toBeVisible();
      await page.reload();
      await record(page);
      await button(page, "Descartar áudio").click();
      await expect(page.getByLabel("Mensagem de voz")).toHaveCount(0);
      for (const [sender, receiver] of [
        [page, creator],
        [creator, page],
      ] as const) {
        const count = await sender.getByLabel("Mensagem de voz").count();
        await record(sender);
        if (sender === page) {
          await page.route("**/api/mensagens/audio/**", (route) => route.abort(), { times: 1 });
          await button(sender, "Enviar áudio").click();
          await expect(sender.getByText(/Não foi possível enviar o áudio/)).toBeVisible();
          await expect(sender.getByLabel("Ouvir antes de enviar")).toBeVisible();
          await expect(receiver.getByLabel("Mensagem de voz")).toHaveCount(0);
        }
        const upload = sender.waitForResponse(
          (r) => r.url().includes("/api/mensagens/audio/") && r.request().method() === "POST",
        );
        await button(sender, "Enviar áudio").click();
        expect((await upload).status()).toBe(204);
        await expect(receiver.getByLabel("Mensagem de voz")).toHaveCount(count + 1, {
          timeout: 20000,
        });
        const audio = receiver.getByLabel("Mensagem de voz").last();
        await audio.evaluate(async (el: HTMLAudioElement) => {
          el.muted = true;
          await el.play();
        });
        await expect
          .poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime))
          .toBeGreaterThan(0.1);
        const path = await audio.getAttribute("src");
        expect((await request.get(path!, { maxRedirects: 0 })).status()).toBe(404);
        await expect(sender.getByLabel("Mensagem de voz")).toHaveCount(count + 1);
        expect(
          await receiver.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
      }
      const url = await creator.getByLabel("Mensagem de voz").last().getAttribute("src");
      await creator.getByLabel("Apagar mensagem").last().click();
      await expect(page.getByLabel("Mensagem de voz")).toHaveCount(1);
      expect((await page.request.get(url!, { maxRedirects: 0 })).status()).toBe(404);
      await page.reload();
      await expect(page.getByLabel("Mensagem de voz")).toHaveCount(1);
    } finally {
      await creator.close();
    }
  });
});
