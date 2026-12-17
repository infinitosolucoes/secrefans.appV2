import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/webhooks/asaas-ads/route";
import { billing, book } from "@/features/ads/billing";
import { adsPaymentConfig } from "@/features/ads/payment-config";
import type { Business } from "@/features/ads/model";

const { rpc, save } = vi.hoisted(() => ({ rpc: vi.fn(), save: vi.fn() }));
vi.mock("@/features/ads/server", () => ({
  live: () => true,
  ads: () => ({
    rpc,
    from: () => ({ update: (values: unknown) => {
      save(values);
      return { eq: () => ({ throwOnError: async () => ({}) }) };
    } }),
  }),
}));
const key = "k".repeat(48), token = "t".repeat(48);
const settings = { APP_STAGE: "producao", ASAAS_ENV: "sandbox", PAYMENT_PROVIDER: "simulado" };
const env = { VERCEL_ENV: "production", ADS_ASAAS_ENV: "production",
  ADS_ASAAS_API_KEY: key, ADS_ASAAS_WEBHOOK_TOKEN: token };
const id = "12345678-1234-4321-8123-123456789012";
const business = { id: "b", customer: "cus_1" } as Business;
const fetchMock = vi.fn<typeof fetch>();
const webhook = (secret: string) => POST(new Request("https://example.test/api/webhooks/asaas-ads", {
  method: "POST", headers: { "asaas-access-token": secret },
  body: JSON.stringify({ id: "evt", event: "PAYMENT_RECEIVED", payment: { id: "pay_1", value: 777 } }),
}));
describe("Asaas Ads em produção", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    for (const [name, value] of Object.entries({ ...settings, ...env, ADS_BILLING_ENABLED: "true",
      SUPABASE_SERVICE_ROLE_KEY: "s".repeat(40) })) vi.stubEnv(name, value);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("não compartilha credenciais nem ativa preview ou sandbox como produção", () => {
    expect(billing()).toBe(true);
    for (const patch of [{ VERCEL_ENV: "preview" }, { ADS_ASAAS_ENV: "sandbox" },
      { ADS_ASAAS_API_KEY: "" }, { ADS_ASAAS_WEBHOOK_TOKEN: "" }])
      expect(adsPaymentConfig(settings, { ...env, ...patch })).toBeNull();
    expect(adsPaymentConfig({ ...settings, ASAAS_API_KEY: key }, env)).toBeNull();
    expect(adsPaymentConfig({ ...settings, APP_STAGE: "hml" }, env)).toBeNull();
    expect(adsPaymentConfig({ ...settings, APP_STAGE: "hml", PAYMENT_PROVIDER: "asaas",
      ASAAS_API_KEY: "sandbox", ASAAS_WEBHOOK_TOKEN: "sandbox-token" }, env)?.env).toBe("sandbox");
  });
  it.each([
    ["pix", "campaign", "PIX", false], ["card", "campaign", "CREDIT_CARD", false],
    ["pix", null, "PIX", false], ["card", null, "CREDIT_CARD", true],
  ] as const)("seleciona %s para %s", async (method, campaign, billingType, recurring) => {
    rpc.mockResolvedValue({ data: { id, amount: 9900 } });
    const payment = { id: "pay_1", value: 99, billingType, invoiceUrl: "https://www.asaas.com/i/1" };
    if (recurring) {
      fetchMock.mockResolvedValueOnce(Response.json({ id: "sub_1" }))
        .mockResolvedValueOnce(Response.json({ data: [payment] }));
    } else fetchMock.mockResolvedValueOnce(Response.json(payment));
    if (method === "pix") fetchMock.mockResolvedValueOnce(Response.json({ payload: "pix" }));
    await book(business, campaign ? "product" : "business", campaign, method);
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.asaas.com/v3/" + (recurring ? "subscriptions" : "payments"));
    const body = JSON.parse(String(options!.body));
    expect(body).toMatchObject({ value: 99, billingType, externalReference: "ads:" + id });
    expect(body.cycle).toBe(recurring ? "MONTHLY" : undefined);
    expect(body.split).toBeUndefined();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ charge: "pay_1",
      subscription: recurring ? "sub_1" : null }));
  });
  it("reserva campanhas sem Asaas na fase gratuita", async () => {
    vi.stubEnv("ADS_BILLING_ENABLED", "false");
    vi.stubEnv("ADS_ASAAS_API_KEY", "");
    rpc.mockResolvedValue({ data: { amount: 0, status: "paid" } });
    await book(business, "shopping", id, "free");
    expect(rpc).toHaveBeenCalledWith("ad_book_free", { bid: business.id, placement: "shopping", campaign: id });
    await expect(book(business, "business", null, "free")).rejects.toThrow();
    await expect(book(business, "shopping", id, "pix")).rejects.toThrow();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("recusa reservas gratuitas na fase paga", async () => {
    await expect(book(business, "shopping", id, "free")).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("rejeita webhook sem autenticação antes de consultar a API", async () => {
    expect((await webhook("wrong")).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("mantém baixas com novas vendas desligadas e usa o valor consultado", async () => {
    vi.stubEnv("ADS_BILLING_ENABLED", "false");
    await expect(book(business, "product", "campaign", "card")).rejects.toThrow();
    fetchMock.mockResolvedValueOnce(Response.json({ id: "pay_1", status: "RECEIVED", value: 15,
      externalReference: "ads:" + id }));
    rpc.mockReturnValue({ throwOnError: async () => ({}) });
    expect((await webhook(token)).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("ad_settle", { ref: id, payment: "pay_1", sub: null,
      gross: 1500, result: "paid" });
  });
});
