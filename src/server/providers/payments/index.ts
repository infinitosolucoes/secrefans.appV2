import "server-only";
import { serverEnv } from "@/lib/env.server";
import { createServiceSupabase } from "@/server/auth/supabase";
import { AsaasPaymentProvider } from "./asaas";
import type { VerifiedProviderEvent } from "./PaymentProvider";
import { isSimulatedAllowed } from "./policy";
import { SimulatedPaymentProvider } from "./simulated";

/** Segredo de desenvolvimento quando SIMULATED_WEBHOOK_SECRET não está definido (só local). */
const DEV_SECRET = "dev-only-simulated-webhook-secret";

export function simulatedPaymentsAllowed(): boolean {
  const env = serverEnv();
  return isSimulatedAllowed({
    provider: env.PAYMENT_PROVIDER,
    nodeEnv: process.env.NODE_ENV,
    vercelEnv: process.env.VERCEL_ENV,
    allowSimulated: env.ALLOW_SIMULATED_PAYMENTS === "true",
    appStage: env.APP_STAGE,
  });
}

export function getSimulatedProvider(): SimulatedPaymentProvider {
  const env = serverEnv();
  if (!simulatedPaymentsAllowed())
    throw new Error("Pagamentos simulados não são permitidos neste ambiente.");
  // Fora do desenvolvimento local, o segredo de desenvolvimento (público no código) não vale.
  if (!env.SIMULATED_WEBHOOK_SECRET && process.env.NODE_ENV === "production")
    throw new Error("SIMULATED_WEBHOOK_SECRET é obrigatório fora do desenvolvimento local.");
  return new SimulatedPaymentProvider(env.SIMULATED_WEBHOOK_SECRET ?? DEV_SECRET);
}

export function getAsaasProvider(): AsaasPaymentProvider {
  const env = serverEnv();
  if (!env.ASAAS_API_KEY) throw new Error("ASAAS_API_KEY não configurada.");
  return new AsaasPaymentProvider({
    apiKey: env.ASAAS_API_KEY,
    env: env.ASAAS_ENV,
    webhookToken: env.ASAAS_WEBHOOK_TOKEN,
  });
}

/** Provedor ativo do ambiente (PAYMENT_PROVIDER). */
export function getPaymentProvider(): SimulatedPaymentProvider | AsaasPaymentProvider {
  return serverEnv().PAYMENT_PROVIDER === "asaas" ? getAsaasProvider() : getSimulatedProvider();
}

export const activeProviderName = () => serverEnv().PAYMENT_PROVIDER;

/**
 * Aplica um evento de pagamento JÁ VERIFICADO no banco. Único caminho que libera acesso;
 * o banco garante idempotência por (provedor, evento) e lança no ledger na mesma transação.
 * Mensalidades geradas pelo provedor viram um pedido de renovação antes da confirmação.
 */
export async function applyPaymentEvent(event: VerifiedProviderEvent): Promise<string> {
  const db = createServiceSupabase();
  if (event.subscriptionId) {
    const { error } = await db.rpc("create_renewal_order", {
      p_provider: event.provider,
      p_provider_ref: event.chargeId,
      p_provider_subscription_id: event.subscriptionId,
      ...(event.grossCents ? { p_gross_cents: event.grossCents } : {}),
    });
    if (error) throw new Error(`create_renewal_order: ${error.code ?? "erro"}`);
  }
  const confirm = () =>
    db.rpc("confirm_payment", {
      p_provider: event.provider,
      p_event_id: event.eventId,
      p_provider_ref: event.chargeId,
      p_status: event.status,
      p_payload: event.payload as never,
      ...(event.netCents != null ? { p_net_cents: event.netCents } : {}),
      ...(event.splitCents ? { p_split_cents: event.splitCents } : {}),
    });
  let { data, error } = await confirm();
  // Cobrança órfã (a criação deu timeout e o pedido ficou sem vínculo): vincula pelo
  // externalReference e tenta de novo.
  if (error?.code === "P0002" && (await attachOrphanCharge(event)))
    ({ data, error } = await confirm());
  if (error) throw new Error(`confirm_payment: ${error.code ?? "erro"}`);
  // 1ª cobrança de uma promoção paga: a assinatura no provedor volta ao preço normal.
  if (data === "paid" && event.provider === "asaas" && event.subscriptionId) {
    const { data: o } = await db
      .from("orders")
      .select("id, promotion_id")
      .eq("provider", event.provider)
      .eq("provider_ref", event.chargeId)
      .maybeSingle();
    if (o?.promotion_id) {
      const { syncPromotionalSubscription } = await import("@/server/subscriptions");
      await syncPromotionalSubscription(o.id).catch(() => undefined); // a conciliação refaz
    }
  }
  return data ?? "ignored";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Vincula ao pedido uma cobrança que o provedor criou mas que não chegou a ser gravada (ex.: timeout
 * na criação). Só para pedido pendente sem cobrança, do mesmo provedor e com o mesmo valor.
 */
export async function attachOrphanCharge(event: VerifiedProviderEvent): Promise<boolean> {
  if (!event.externalReference || !UUID.test(event.externalReference) || !event.grossCents)
    return false;
  const db = createServiceSupabase();
  const { data: order } = await db
    .from("orders")
    .select("id, status, provider_ref, gross_cents")
    .eq("id", event.externalReference)
    .maybeSingle();
  if (!order || order.status !== "pending" || order.provider_ref) return false;
  if (order.gross_cents !== event.grossCents) return false;
  const { error } = await db.rpc("attach_order_charge", {
    p_order_id: order.id,
    p_provider: event.provider,
    p_provider_ref: event.chargeId,
    ...(event.subscriptionId ? { p_provider_subscription_id: event.subscriptionId } : {}),
  });
  return !error;
}
