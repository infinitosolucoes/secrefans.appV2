import type { AsaasConfig } from "@/server/providers/payments/asaas";

type Settings = {
  APP_STAGE: string;
  PAYMENT_PROVIDER: string;
  ASAAS_ENV: string;
  ASAAS_API_KEY?: string;
  ASAAS_WEBHOOK_TOKEN?: string;
};

// Production Ads never borrows the credentials used by creators or by the sandbox.
export function adsPaymentConfig(
  settings: Settings,
  env: Record<string, string | undefined>,
): AsaasConfig | null {
  if (settings.APP_STAGE === "producao") {
    const apiKey = env.ADS_ASAAS_API_KEY?.trim();
    const webhookToken = env.ADS_ASAAS_WEBHOOK_TOKEN?.trim();
    if (env.VERCEL_ENV !== "production" || env.ADS_ASAAS_ENV !== "production" ||
        !apiKey || apiKey.length < 20 || !webhookToken || webhookToken.length < 32 ||
        apiKey === webhookToken || apiKey === settings.ASAAS_API_KEY ||
        webhookToken === settings.ASAAS_WEBHOOK_TOKEN) return null;
    return { apiKey, webhookToken, env: "production" };
  }
  if (settings.PAYMENT_PROVIDER !== "asaas" || settings.ASAAS_ENV !== "sandbox" ||
      !settings.ASAAS_API_KEY || !settings.ASAAS_WEBHOOK_TOKEN) return null;
  return { apiKey: settings.ASAAS_API_KEY, webhookToken: settings.ASAAS_WEBHOOK_TOKEN, env: "sandbox" };
}
