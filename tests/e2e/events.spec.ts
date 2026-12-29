import { expect, test, type Page } from "@playwright/test";
import { login, passMfa, serviceClient, USERS } from "./helpers";

test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

const suffix = Date.now().toString(36);
const titlePrefix = `Encontro E2E ${suffix}`;
let originalFlag: boolean | undefined;
let createdVerification: string | undefined;
let grantedCreatorRole = false;

test.beforeAll(async () => {
  const db = serviceClient();
  const flag = await db
    .from("feature_flags")
    .select("enabled")
    .eq("key", "events_enabled")
    .single();
  if (flag.error) throw flag.error;
  originalFlag = flag.data.enabled;
  const enabled = await db
    .from("feature_flags")
    .update({ enabled: true })
    .eq("key", "events_enabled");
  if (enabled.error) throw enabled.error;

  const role = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", USERS.creator.id)
    .eq("role", "creator")
    .maybeSingle();
  if (role.error) throw role.error;
  if (!role.data) {
    const granted = await db
      .from("user_roles")
      .insert({ user_id: USERS.creator.id, role: "creator" });
    if (granted.error) throw granted.error;
    grantedCreatorRole = true;
  }

  const verification = await db
    .from("creator_verifications")
    .select("id")
    .eq("user_id", USERS.creator.id)
    .eq("status", "approved")
    .maybeSingle();
  if (verification.error) throw verification.error;
  if (!verification.data) {
    const approved = await db
      .from("creator_verifications")
      .insert({
        user_id: USERS.creator.id,
        status: "approved",
        legal_name: "Criador Teste",
        birth_date: "1990-01-01",
        document_front_path: "teste/documento.jpg",
        selfie_path: "teste/selfie.jpg",
        decided_at: new Date().toISOString(),
        decision_reason: "Identidade aprovada para teste",
      })
      .select("id")
      .single();
    if (approved.error) throw approved.error;
    createdVerification = approved.data.id;
  }
});

test.afterAll(async () => {
  const db = serviceClient();
  const { data: events, error } = await db
    .from("events")
    .select("id")
    .like("title", `${titlePrefix}%`);
  if (error) throw error;
  const ids = (events ?? []).map(({ id }) => id);
  const cleanup = await Promise.all([
    ids.length ? db.from("reports").delete().eq("target_type", "event").in("target_id", ids) : null,
    ids.length ? db.from("events").delete().in("id", ids) : null,
    createdVerification
      ? db.from("creator_verifications").delete().eq("id", createdVerification)
      : null,
    grantedCreatorRole
      ? db.from("user_roles").delete().eq("user_id", USERS.creator.id).eq("role", "creator")
      : null,
    originalFlag !== undefined
      ? db.from("feature_flags").update({ enabled: originalFlag }).eq("key", "events_enabled")
      : null,
  ]);
  for (const result of cleanup) {
    if (result?.error) throw result.error;
  }
});

function futureStart(days: number) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 16);
}

async function publishEvent(page: Page, title: string, admission = "paid") {
  const orders = () =>
    serviceClient()
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("buyer_id", USERS.creator.id)
      .throwOnError();
  const before = await orders();
  await login(page, USERS.creator.email);
  await page.goto("/estudio/eventos");
  await page.getByRole("link", { name: "Novo evento" }).click();
  if (admission === "paid") {
    await page.locator("#event-banner").setInputFiles("public/brand/sofia.webp");
    await expect(page.getByAltText("Prévia do banner")).toBeVisible();
  }
  await page.getByLabel("Título").fill(title);
  await page.getByLabel("Descrição").fill("Encontro de teste do catálogo.");
  await page.getByLabel("Data e hora de início").fill(futureStart(2));
  await page.getByLabel("Fuso horário").fill("UTC");
  await page.getByLabel("Cidade").fill("Curitiba");
  await page.getByLabel("Local ou endereço").fill("Casa Cultural");
  await page.getByLabel("Tipo de entrada").selectOption(admission);
  if (admission === "paid")
    await page.getByLabel("Link externo de ingressos").fill("https://example.org/ingressos");
  await page.getByRole("button", { name: "Publicar evento" }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  expect((await orders()).count).toBe(before.count);
  const manageUrl = page.url();
  const eventPath = await page
    .getByRole("link", { name: "Abrir página pública" })
    .getAttribute("href");
  if (!eventPath) throw new Error("Evento sem link público");
  return { manageUrl, eventPath };
}

test("publica, filtra, confirma, desfaz, edita e cancela", async ({ page, browser }) => {
  const title = `${titlePrefix} Agenda`;
  const { manageUrl, eventPath } = await publishEvent(page, title);
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const fan = await visitor.newPage();
    await fan.setViewportSize({ width: 390, height: 844 });
    await fan.goto(eventPath);
    await expect(fan).toHaveURL(/\/aviso-18\?next=/);
    await fan.getByRole("button", { name: "Tenho 18 anos ou mais" }).click();
    await fan.waitForURL(`**${eventPath}`);
    await expect(fan.getByRole("heading", { name: title })).toBeVisible();
    await expect
      .poll(() =>
        fan
          .getByAltText(`Banner de ${title}`)
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
      )
      .toBeGreaterThan(0);
    await expect(
      fan.getByRole("link", { name: "Comprar ingresso no site externo" }),
    ).toHaveAttribute("href", "https://example.org/ingressos");
    await expect(
      fan.getByText("Confirmar presença não reserva nem compra ingresso."),
    ).toBeVisible();
    await fan
      .getByRole("navigation", { name: "Navegação", exact: true })
      .getByRole("link", { name: "Eventos" })
      .click();
    await fan.getByLabel("Período").selectOption("7");
    await fan.getByLabel("Cidade").fill("Curitiba");
    await fan.getByLabel("Modalidade").selectOption("in_person");
    await fan.getByLabel("Tipo de entrada").selectOption("paid");
    await fan.getByRole("button", { name: "Filtrar" }).click();
    await expect(fan.getByRole("link", { name: title })).toBeVisible();
    await fan.getByLabel("Tipo de entrada").selectOption("free");
    await fan.getByRole("button", { name: "Filtrar" }).click();
    await expect(fan.getByRole("link", { name: title })).toHaveCount(0);
    await login(fan, USERS.fan.email);
    await fan.goto(eventPath);
    await fan.getByRole("button", { name: "Confirmar presença", exact: true }).click();
    await expect(fan.getByText("Presença confirmada")).toBeVisible();
    await fan.goto("/eventos/minha-agenda");
    await expect(fan.getByRole("link", { name: title })).toBeVisible();
    await fan.getByRole("link", { name: title }).click();
    await fan.getByRole("button", { name: "Desfazer confirmação" }).click();
    await expect(
      fan.getByRole("button", { name: "Confirmar presença", exact: true }),
    ).toBeVisible();
    await fan.goto("/eventos/minha-agenda");
    await expect(fan.getByRole("link", { name: title })).toHaveCount(0);
    await fan.goto(eventPath);
    await fan.getByRole("button", { name: "Confirmar presença", exact: true }).click();
    await expect(fan.getByText("Presença confirmada")).toBeVisible();

    await page.goto(manageUrl);
    const attendees = page.getByRole("region", { name: "Participantes confirmados" });
    await expect(attendees.getByRole("listitem")).toHaveCount(1);
    await expect(attendees).toContainText("@fa_teste");
    await page.getByLabel("Local ou endereço").fill("Casa Cultural Norte");
    await page.getByRole("button", { name: "Remover banner" }).click();
    await page.getByLabel("Data e hora de início").fill(futureStart(3));
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("button", { name: "Salvar alterações" })).toBeEnabled();
    await fan.goto("/eventos/minha-agenda");
    await expect(fan.getByText(/Casa Cultural Norte/)).toBeVisible();
    await expect(fan.getByAltText(`Banner de ${title}`)).toHaveCount(0);
    await page.getByText("Cancelar evento", { exact: true }).click();
    await page.getByRole("button", { name: "Confirmar cancelamento do evento" }).click();
    await expect(page.getByText("Presenças antes do cancelamento")).toBeVisible();
    await fan.reload();
    await expect(fan.getByText("Cancelado", { exact: true })).toBeVisible();
    await fan.getByRole("link", { name: title }).click();
    await expect(fan.getByText(/As confirmações foram encerradas/)).toBeVisible();
    await fan.goto("/eventos");
    await expect(fan.getByRole("link", { name: title })).toHaveCount(0);
  } finally {
    await visitor.close();
  }
});

test("retira evento denunciado e esconde a aba com a flag desligada", async ({ page, browser }) => {
  const title = `${titlePrefix} Moderação`;
  const { eventPath } = await publishEvent(page, title, "free");
  const fanContext = await browser.newContext({
    storageState: await page.context().storageState(),
  });
  try {
    await fanContext.clearCookies({ name: /auth-token/ });
    const fan = await fanContext.newPage();
    await login(fan, USERS.fan.email);
    await fan.goto(eventPath);
    await fan.getByText("Denunciar evento", { exact: true }).click();
    await fan.getByLabel("Motivo", { exact: true }).selectOption("spam");
    await fan.getByRole("button", { name: "Enviar denúncia" }).click();
    await expect(fan.getByText(/Denúncia enviada/)).toBeVisible();
    await fanContext.clearCookies({ name: /auth-token/ });
    await login(fan, USERS.admin.email);
    await passMfa(fan);
    await fan.goto("/super-admin/denuncias");
    const report = fan.getByRole("listitem").filter({ hasText: title });
    await report.getByLabel(/Motivo/).fill("Evento retirado no teste de moderação.");
    await report.getByLabel(/Retirar o conteúdo denunciado/).check();
    await report.getByRole("button", { name: "Registrar decisão" }).click();
    await expect(report).toHaveCount(0);
    await page.goto(eventPath);
    await expect(page.getByRole("heading", { name: title })).toHaveCount(0);

    const { error } = await serviceClient()
      .from("feature_flags")
      .update({ enabled: false })
      .eq("key", "events_enabled");
    if (error) throw error;
    await page.goto("/explorar");
    await expect(page.getByRole("link", { name: "Eventos", exact: true })).toHaveCount(0);
    expect((await page.goto("/eventos"))?.status()).toBe(404);
    expect((await page.goto("/estudio/eventos"))?.status()).toBe(404);
    expect((await page.goto("/eventos/minha-agenda"))?.status()).toBe(404);
  } finally {
    await fanContext.close();
  }
});
