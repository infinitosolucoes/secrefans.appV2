import { expect, test } from "@playwright/test";
import { login, serviceClient, SUPABASE_URL, USERS } from "./helpers";
import { randomUUID } from "node:crypto";

test.skip(
  !["127.0.0.1", "localhost"].includes(new URL(SUPABASE_URL).hostname),
  "Requer o Supabase local.",
);

let addedCreatorRole = false;
test.beforeAll(async () => {
  const db = serviceClient();
  const role = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", USERS.creator.id)
    .eq("role", "creator")
    .maybeSingle();
  expect(role.error).toBeNull();
  if (!role.data) {
    const { error } = await db
      .from("user_roles")
      .insert({ user_id: USERS.creator.id, role: "creator" });
    expect(error).toBeNull();
    addedCreatorRole = true;
  }
});

test.afterAll(async () => {
  if (addedCreatorRole)
    await serviceClient()
      .from("user_roles")
      .delete()
      .eq("user_id", USERS.creator.id)
      .eq("role", "creator");
});

test("Studio mantém o histórico acessível e bloqueia geração com a Sofia desligada", async ({
  page,
}) => {
  await login(page, USERS.creator.email);
  await page.goto("/estudio/sofia");
  await expect(page.getByRole("heading", { name: "Sofia AI" })).toBeAttached();
  await expect(page.getByRole("navigation", { name: "Histórico de conversas" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Mensagem para a Sofia" })).toBeDisabled();
  await expect(
    page.getByRole("region", { name: "Chat da Sofia" }).getByRole("status"),
  ).toContainText("temporariamente indisponível");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Histórico de conversas" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toBeAttached();
});

test("fã acessa a ajuda da Sofia sem ganhar acesso ao Studio", async ({ page }) => {
  await login(page, USERS.fan.email);
  await page.goto("/estudio/sofia");
  await expect(page).toHaveURL(/\/inicio/);
  const launcher = page.getByRole("button", { name: "Conversar com a Sofia" });
  await expect(launcher).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await launcher.click();
  const dialog = page.getByRole("dialog", { name: "Sofia AI" });
  await expect(dialog.getByRole("textbox", { name: "Mensagem para a Sofia" })).toBeDisabled();
  await dialog.getByRole("link", { name: "Abrir histórico" }).click();
  await expect(page).toHaveURL(/\/mensagens\/sofia/);
  await expect(launcher).toHaveCount(0);
  const response = await page.request.get("/api/sofia/conversations");
  expect(response.status()).toBe(200);
  await expect(page.getByRole("region", { name: "Chat da Sofia" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Falar com a equipe" })).toHaveAttribute("href", "/mensagens/suporte");
});

test("criador abre pelo teclado, guarda a resposta, recebe o limite e exclui a conversa", async ({
  page,
}) => {
  test.skip(
    process.env.SOFIA_E2E_STUB_GATEWAY !== "1",
    "Requer credencial fictícia e Supabase descartável para o teste do chat.",
  );
  const db = serviceClient();
  const config = await db.from("sofia_config").update({ enabled: true }).eq("id", true);
  expect(config.error).toBeNull();
  let id: string | undefined;
  let delayedStarted = false;
  let releaseDelayed = () => {};
  const delayed = new Promise<void>((resolve) => {
    releaseDelayed = resolve;
  });
  try {
    const contenders = [randomUUID(), randomUUID()];
    const reservations = await Promise.all(
      contenders.map((p_request) =>
        db.rpc("sofia_reserve", { p_creator: USERS.creator.id, p_request }),
      ),
    );
    expect(reservations.map(({ error }) => error)).toEqual([null, null]);
    expect(reservations.map(({ data }) => data.code).sort()).toEqual(["busy", "reserved"]);
    const winner = contenders[reservations.findIndex(({ data }) => data.code === "reserved")];
    const settled = await db.rpc("sofia_finish", {
      p_creator: USERS.creator.id,
      p_request: winner,
      p_status: "cancelled",
    });
    expect(settled.error).toBeNull();

    let attempts = 0;
    await page.route("**/api/sofia/chat", async (route) => {
      attempts++;
      if (attempts === 2) return route.fulfill({ status: 429, json: { code: "limit" } });
      if (attempts === 3) {
        delayedStarted = true;
        await delayed;
        return route.abort().catch(() => {});
      }
      const payload = route.request().postDataJSON();
      const args = { p_creator: USERS.creator.id, p_request: payload.requestId };
      const reserve = await db.rpc("sofia_reserve", args);
      expect(reserve.data.code).toBe("reserved");
      const started = await db.rpc("sofia_begin", { ...args, p_message: payload.message });
      expect(started.error).toBeNull();
      id = started.data.conversationId;
      const text = "Prepare duas legendas para a semana.";
      const saved = await db
        .from("sofia_messages")
        .update({ content: text })
        .eq("request_id", payload.requestId)
        .eq("role", "assistant");
      expect(saved.error).toBeNull();
      const finished = await db.rpc("sofia_finish", { ...args, p_status: "complete" });
      expect(finished.error).toBeNull();
      return route.fulfill({
        contentType: "application/x-ndjson",
        body:
          [
            { type: "start", conversationId: id },
            { type: "text", delta: "Prepare duas legendas " },
            { type: "text", delta: "para a semana." },
            { type: "end", status: "complete" },
          ]
            .map((event) => JSON.stringify(event))
            .join("\n") + "\n",
      });
    });
    await login(page, USERS.creator.email);
    await page.goto("/estudio");
    const launcher = page.getByRole("button", { name: "Conversar com a Sofia" });
    await launcher.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Sofia AI" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(launcher).toBeFocused();
    await page.setViewportSize({ width: 390, height: 844 });
    await launcher.click();
    expect((await dialog.boundingBox())?.height).toBe(844);
    await dialog.getByRole("textbox").fill("Planejar publicações");
    await dialog.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect(dialog.getByText("Prepare duas legendas para a semana.")).toBeVisible();
    await dialog.getByRole("link", { name: "Abrir histórico" }).click();
    await page.waitForURL("**/estudio/sofia");
    await expect(page.getByRole("navigation", { name: "Histórico de conversas" })).toBeVisible();
    await page.reload();
    await page
      .getByRole("navigation", { name: "Histórico de conversas" })
      .getByRole("button", { name: "Planejar publicações" })
      .click();
    await expect(page.getByText("Prepare duas legendas para a semana.")).toBeVisible();
    await page.getByRole("textbox", { name: "Mensagem para a Sofia" }).fill("Mais ideias");
    await page.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect(page.getByText(/atingiu o limite diário/)).toBeVisible();
    await page.getByRole("textbox", { name: "Mensagem para a Sofia" }).fill("Pedido em andamento");
    await page.getByRole("button", { name: "Enviar mensagem" }).click();
    await expect.poll(() => delayedStarted).toBe(true);
    await page.getByRole("button", { name: "Interromper resposta" }).click();
    await expect(page.getByText("Resposta interrompida.")).toBeVisible();
    releaseDelayed();
    await page.getByRole("button", { name: "Excluir conversa" }).click();
    await page
      .getByRole("group", { name: "Confirmar exclusão" })
      .getByRole("button", { name: "Excluir", exact: true })
      .click();
    await expect(page.getByText("Conversa excluída.")).toBeVisible();
  } finally {
    releaseDelayed();
    if (id) await db.rpc("sofia_delete", { p_creator: USERS.creator.id, p_conversation: id });
    await db.from("sofia_config").update({ enabled: false }).eq("id", true);
  }
});
