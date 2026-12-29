// Execute only in the trusted environment that holds both Ads secrets.
// Never create a payment or modify a webhook associated with another URL.
import assert from "node:assert/strict";
const env = process.env;
const key = env.ADS_ASAAS_API_KEY?.trim();
const token = env.ADS_ASAAS_WEBHOOK_TOKEN?.trim();
assert(env.APP_STAGE === "producao" && env.VERCEL_ENV === "production" &&
  env.ADS_ASAAS_ENV === "production" && env.ADS_BILLING_ENABLED === "false",
  "Prepare o ambiente de produção com as vendas ainda desativadas.");
assert(key && key.length >= 20 && token && token.length >= 32 && token.length <= 255 &&
  key !== token && key !== env.ASAAS_API_KEY && token !== env.ASAAS_WEBHOOK_TOKEN,
  "Credenciais comerciais exclusivas são obrigatórias.");
const url = "https://www.secretfans.app.br/api/webhooks/asaas-ads";
const events = [
  "PAYMENT_CONFIRMED", "PAYMENT_RECEIVED", "PAYMENT_OVERDUE", "PAYMENT_DELETED",
  "PAYMENT_REFUNDED", "PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_AWAITING_CHARGEBACK_REVERSAL",
];
const name = "SecretFans Ads";
const endpoint = "https://api.asaas.com/v3/webhooks";
async function api(path, method = "GET", body) {
  const res = await fetch(endpoint + path, {
    method, redirect: "error", signal: AbortSignal.timeout(15000),
    headers: { access_token: key, "Content-Type": "application/json", "User-Agent": "SecretFans-Ads" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw Error("Falha de configuração do webhook HTTP " + res.status);
  return res.json();
}
async function lookup() {
  const page = await api("?limit=100");
  const matches = page.data.filter(w => w.url === url);
  assert(!page.hasMore && matches.length <= 1 && (!matches.length || matches[0].name === name),
    "Confira os webhooks existentes antes de prosseguir.");
  return matches[0];
}
const previous = await lookup();
if (process.argv.includes("--apply")) {
  await api(previous ? "/" + encodeURIComponent(previous.id) : "", previous ? "PUT" : "POST", {
    name, url, events, email: "nao-responda@secretfans.app.br",
    enabled: true, interrupted: false, apiVersion: 3, authToken: token, sendType: "SEQUENTIALLY",
  });
}
const current = await lookup();
assert(current?.enabled && !current.interrupted && current.sendType === "SEQUENTIALLY" &&
  events.every(event => current.events.includes(event)), "Webhook comercial ainda não configurado.");
console.log("Webhook de produção do SecretFans Ads habilitado.");
