import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/webhooks/asaas/validacao-saque/route";
import { validateTransferRequest } from "@/server/payouts";

vi.mock("@/server/payouts", () => ({ validateTransferRequest: vi.fn() }));

const tokenAsaas = "a".repeat(32);
const tokenBrilha = "b".repeat(32);
const transferencia = "12e79df3-8cc5-4a7f-84bc-a52a3a33b540";
const saqueBrilha = "81ada513-56d9-4a56-91fd-b861f883787f";
const projetoBrilha = "abcdefghijklmnopqrstuvwxyz".slice(0, 20);
const urlBrilha = `https://${projetoBrilha}.supabase.co/functions/v1/asaas-validacao-saque`;
const urlAsaas = `https://api-sandbox.asaas.com/v3/transfers/${transferencia}`;
const fetchMock = vi.fn<typeof fetch>();
const validaSecretFans = vi.mocked(validateTransferRequest);
const pagamento = "pay_brilha_sandbox";
const pixRefund = { id: transferencia, payment: pagamento, value: 3.21, type: "CREDIT_REFUND", status: "AWAITING_REQUEST" };

function eventoEstorno(payment = pagamento) {
  return new Request("https://secretfans.test/api/webhooks/asaas/validacao-saque", {
    method: "POST",
    headers: { "asaas-access-token": tokenAsaas },
    body: JSON.stringify({ type: "PIX_REFUND", pixRefund: { ...pixRefund, payment, dadosBancarios: "omitidos" } }),
  });
}

function evento(token = tokenAsaas, externalReference?: string) {
  return new Request("https://secretfans.test/api/webhooks/asaas/validacao-saque", {
    method: "POST",
    headers: { "asaas-access-token": token },
    body: JSON.stringify({
      type: "TRANSFER",
      transfer: { id: transferencia, externalReference, value: 1.23 },
    }),
  });
}

describe("validação Asaas com o Brilha no Sandbox compartilhado", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "s".repeat(24));
    vi.stubEnv("APP_STAGE", "hml");
    vi.stubEnv("ASAAS_ENV", "sandbox");
    vi.stubEnv("ASAAS_API_KEY", "$aact_hmlg_chave_ficticia");
    vi.stubEnv("ASAAS_TRANSFER_VALIDATION_TOKEN", tokenAsaas);
    vi.stubEnv("BRILHA_SUPABASE_HML_REF", projetoBrilha);
    vi.stubEnv("BRILHA_ASAAS_VALIDATION_TOKEN", tokenBrilha);
    validaSecretFans.mockResolvedValue({ status: "REFUSED", refuseReason: "Recusa local" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("não consulta o Asaas nem o Brilha quando o token de entrada é inválido", async () => {
    expect((await POST(evento("incorreto"))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(validaSecretFans).not.toHaveBeenCalled();
  });

  it("consulta a referência no Sandbox e encaminha apenas o ID com o token do Brilha", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ id: transferencia, externalReference: saqueBrilha }))
      .mockResolvedValueOnce(Response.json({ status: "APPROVED" }));

    expect(await (await POST(evento())).json()).toEqual({ status: "APPROVED" });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      urlAsaas,
      expect.objectContaining({ method: "GET" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      urlBrilha,
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json", "asaas-access-token": tokenBrilha },
        body: JSON.stringify({ type: "TRANSFER", transfer: { id: transferencia } }),
        redirect: "error",
      }),
    );
    expect(validaSecretFans).not.toHaveBeenCalled();
  });

  it("mantém a validação da SecretFans para saques próprios e em produção", async () => {
    await POST(evento(tokenAsaas, `withdrawal:${saqueBrilha}`));
    vi.stubEnv("ASAAS_ENV", "production");
    await POST(evento(tokenAsaas, saqueBrilha));
    expect(validaSecretFans).toHaveBeenCalledTimes(2);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mantém a validação local quando o Asaas confirma uma referência própria", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        id: transferencia,
        externalReference: `withdrawal:${saqueBrilha}`,
      }),
    );
    await POST(evento());
    expect(validaSecretFans).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("repassa a recusa e não tenta aprovar localmente quando o Brilha está indisponível", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ id: transferencia, externalReference: saqueBrilha }))
      .mockResolvedValueOnce(Response.json({ status: "REFUSED" }))
      .mockResolvedValueOnce(Response.json({ id: transferencia, externalReference: saqueBrilha }))
      .mockResolvedValueOnce(Response.json({}, { status: 503 }));
    expect(await (await POST(evento())).json()).toMatchObject({ status: "REFUSED" });
    expect((await POST(evento())).status).toBe(503);
    expect(validaSecretFans).not.toHaveBeenCalled();
  });

  it("encaminha o estorno cadastrado e omite dados privados do callback", async () => {
    vi.stubEnv("BRILHA_ASAAS_SANDBOX_REFUND_PAYMENTS", pagamento);
    fetchMock.mockResolvedValueOnce(Response.json({ status: "APPROVED" }));
    expect(await (await POST(eventoEstorno())).json()).toEqual({ status: "APPROVED" });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(urlBrilha, expect.objectContaining({
      body: JSON.stringify({ type: "PIX_REFUND", pixRefund }),
    }));
    expect(validaSecretFans).not.toHaveBeenCalled();
  });

  it("preserva a decisão anterior para outras cobranças e fora do Sandbox", async () => {
    vi.stubEnv("BRILHA_ASAAS_SANDBOX_REFUND_PAYMENTS", pagamento);
    await POST(eventoEstorno("pay_outro_produto"));
    vi.stubEnv("ASAAS_ENV", "production");
    await POST(eventoEstorno());
    expect(validaSecretFans).toHaveBeenCalledTimes(2);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
