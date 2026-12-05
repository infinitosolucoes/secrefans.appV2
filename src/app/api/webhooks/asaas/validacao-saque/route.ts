import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env.server";
import type { ValidationRequest } from "@/lib/transfer-validation";
import { reportError } from "@/server/monitoring";
import { validateTransferRequest } from "@/server/payouts";
import { AsaasPaymentProvider } from "@/server/providers/payments/asaas";

const sha = (s: string) => createHash("sha256").update(s).digest();
const refuse = (refuseReason: string) => NextResponse.json({ status: "REFUSED", refuseReason });
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function encaminharBrilha(body: ValidationRequest, env: ReturnType<typeof serverEnv>) {
  const t = body?.transfer;
  if (
    env.APP_STAGE !== "hml" ||
    env.ASAAS_ENV !== "sandbox" ||
    (!env.BRILHA_SUPABASE_HML_REF && !env.BRILHA_ASAAS_VALIDATION_TOKEN) ||
    body?.type !== "TRANSFER" ||
    typeof t?.id !== "string" ||
    !uuid.test(t.id) ||
    (typeof t.externalReference === "string" && /^withdrawal:/i.test(t.externalReference))
  ) {
    return null;
  }

  if (
    !env.ASAAS_API_KEY?.startsWith("$aact_hmlg_") ||
    !env.BRILHA_SUPABASE_HML_REF ||
    !env.BRILHA_ASAAS_VALIDATION_TOKEN
  ) {
    throw new Error("Configuração de homologação incompleta");
  }
  const asaas = new AsaasPaymentProvider({ apiKey: env.ASAAS_API_KEY, env: "sandbox" });
  const transferencia = await asaas.getTransfer(t.id, 2_000);
  if (transferencia.id !== t.id) throw new Error("Transferência não confere");
  // O Asaas pode omitir a referência na solicitação de validação. O Brilha usa o UUID do saque.
  if (
    typeof transferencia.externalReference !== "string" ||
    !uuid.test(transferencia.externalReference)
  ) {
    return null;
  }

  const url = `https://${env.BRILHA_SUPABASE_HML_REF}.supabase.co/functions/v1/asaas-validacao-saque`;
  const resposta = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "asaas-access-token": env.BRILHA_ASAAS_VALIDATION_TOKEN,
    },
    body: JSON.stringify({ type: "TRANSFER", transfer: { id: t.id } }),
    redirect: "error",
    signal: AbortSignal.timeout(6_000),
  });
  if (!resposta.ok) throw new Error("Validador do Brilha indisponível");
  const resultado = await resposta.json();
  if (resultado?.status === "APPROVED") return NextResponse.json({ status: "APPROVED" });
  if (resultado?.status === "REFUSED") return refuse("Transferência recusada pelo Brilha");
  throw new Error("Resposta inválida do validador do Brilha");
}

/**
 * Mecanismo de validação de saque do Asaas (Integrações → Mecanismos de segurança): o Asaas
 * pergunta se a transferência foi pedida pela Secretfans. Na conta Sandbox compartilhada,
 * saques com referência do Brilha são validados pelo próprio Brilha.
 */
export async function POST(request: Request) {
  const env = serverEnv();
  const expected = env.ASAAS_TRANSFER_VALIDATION_TOKEN;
  const received = request.headers.get("asaas-access-token") ?? "";
  if (!expected || !timingSafeEqual(sha(received), sha(expected)))
    return NextResponse.json({ ok: false }, { status: 401 });
  let body: ValidationRequest;
  try {
    body = (await request.json()) as ValidationRequest;
  } catch {
    return refuse("Requisição inválida");
  }
  try {
    const validacaoBrilha = await encaminharBrilha(body, env);
    if (validacaoBrilha) return validacaoBrilha;
  } catch (e) {
    reportError("webhook.validacao-saque.brilha", e);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  try {
    return NextResponse.json(await validateTransferRequest(body));
  } catch (e) {
    reportError("webhook.validacao-saque", e);
    return refuse("Erro ao validar na Secretfans");
  }
}
