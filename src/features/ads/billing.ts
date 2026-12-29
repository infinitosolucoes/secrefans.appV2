import "server-only";
import { serverEnv } from "@/lib/env.server";
import { AsaasPaymentProvider, normalizeAsaasStatus } from "@/server/providers/payments/asaas";
import { adsPaymentConfig } from "./payment-config";
import type { VerifiedProviderEvent } from "@/server/providers/payments/PaymentProvider";
import { ads, live } from "./server";
import type { Business } from "./model";
export function adsProvider() {
  const config = adsPaymentConfig(serverEnv(), process.env);
  if (!config) throw Error("Asaas Ads indisponível");
  return new AsaasPaymentProvider(config);
}
export function canManagePayments() {
  return !!adsPaymentConfig(serverEnv(), process.env);
}
export function freeAds() {
  return process.env.ADS_BILLING_ENABLED !== "true";
}
export function billing() {
  return live() && !freeAds() && canManagePayments();
}
export async function book(b: Business, placement: string, campaign: string | null, pay: string) {
  if (pay === "free" && freeAds() && live() && campaign) {
    const { data, error } = await ads().rpc("ad_book_free", { bid: b.id, placement, campaign });
    if (error || !data || data.amount !== 0 || data.status !== "paid")
      throw Error("Reserva gratuita indisponível");
    return;
  }
  if (!billing() || !["pix", "card"].includes(pay)) throw Error("Cobranças indisponíveis");
  const db = ads(),
    provider = adsProvider();
  const customerId = await provider.ensureCustomer({
    existingId: b.customer,
    name: b.legal,
    cpf: b.cnpj,
    userId: b.id,
  });
  if (!b.customer)
    await db.from("businesses").update({ customer: customerId }).eq("id", b.id).throwOnError();
  const { data: o, error } = await db.rpc("ad_book", { bid: b.id, placement, campaign, pay });
  if (!o || error) throw Error("Confira disponibilidade, período ou assinatura em andamento");
  if (!o.amount) return;
  const input = {
    orderId: "ads:" + o.id,
    customerId,
    amount: o.amount,
    method: pay === "pix" ? ("pix" as const) : ("card" as const),
    description: "SecretFans Ads • " + placement,
  };
  const recurring = !campaign && pay === "card";
  // After a network timeout the provider may already have created the charge.
  // Recover by the exact order reference without sending a second POST.
  const issue = async () => {
    try {
      return recurring
        ? await provider.createSubscription(input)
        : { charge: await provider.createCharge(input), subscriptionId: null };
    } catch (error) {
      if (recurring) {
        const found = await provider.findSubscriptionByReference(input.orderId);
        if (found) return found;
      } else {
        const payment = await provider.findPaymentByReference(input.orderId);
        if (payment) return { charge: await provider.getCharge(payment.id), subscriptionId: null };
      }
      throw error;
    }
  };
  const { charge, subscriptionId } = await issue();
  if (charge.amount !== o.amount || !charge.providerChargeId ||
      (recurring && !subscriptionId)) throw Error("Cobrança Ads divergente");
  await db
    .from("ad_orders")
    .update({
      charge: charge.providerChargeId,
      subscription: subscriptionId,
      invoice: charge.checkoutUrl,
      pix: charge.pix?.copyPaste,
    })
    .eq("id", o.id)
    .throwOnError();
}
export async function settle(
  event: Pick<
    VerifiedProviderEvent,
    "externalReference" | "subscriptionId" | "grossCents" | "status" | "chargeId"
  >,
) {
  let ref = event.externalReference?.startsWith("ads:") ? event.externalReference.slice(4) : "";
  if (!ref && canManagePayments() && (event.subscriptionId || serverEnv().APP_STAGE === "producao")) {
    const { data, error } = await ads()
      .from("ad_orders")
      .select("id")
      .eq(event.subscriptionId ? "subscription" : "charge", event.subscriptionId ?? event.chargeId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    ref = data?.id ?? "";
  }
  if (!ref) return false;
  if (!canManagePayments() || !event.grossCents || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ref))
    throw Error("Cobrança Ads inválida");
  await ads()
    .rpc("ad_settle", {
      ref,
      payment: event.chargeId,
      sub: event.subscriptionId ?? null,
      gross: event.grossCents,
      result: event.status,
    })
    .throwOnError();
  return true;
}
export async function reconcileAds() {
  if (!canManagePayments()) return;
  const provider = adsProvider();
  const { data, error } = await ads()
    .from("ad_orders")
    .select()
    .in("status", ["pending", "paid", "failed"])
    .not("charge", "is", null)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  for (const o of data ?? []) {
    const p = await provider.getPayment(o.charge!);
    const status = normalizeAsaasStatus(p);
    if (status && status !== o.status)
      await settle({
        externalReference: "ads:" + o.id,
        chargeId: p.id,
        subscriptionId: p.subscription ?? undefined,
        grossCents: Math.round(p.value * 100),
        status,
      });
  }
}
