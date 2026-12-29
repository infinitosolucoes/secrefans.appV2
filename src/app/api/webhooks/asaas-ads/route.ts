import { adsProvider, canManagePayments, settle } from "@/features/ads/billing";
import { serverEnv } from "@/lib/env.server";
import { AsaasError, IgnoredEvent } from "@/server/providers/payments/asaas";

// No fallback to the creator ledger, withdrawals or the sandbox webhook.
export async function POST(request: Request) {
  if (serverEnv().APP_STAGE !== "producao" || !canManagePayments())
    return new Response(null, { status: 404 });
  const provider = adsProvider();
  if (!provider.checkWebhookToken(request.headers)) return new Response(null, { status: 401 });
  try {
    const event = await provider.verifyWebhook(request.headers, await request.text());
    const applied = await settle(event);
    return Response.json({ ok: true, applied });
  } catch (error) {
    if (error instanceof IgnoredEvent) return Response.json({ ok: true, applied: false });
    if (error instanceof AsaasError && error.status === 400 && error.message === "corpo inválido")
      return new Response(null, { status: 400 });
    // The provider must retry if verification or persistence failed.
    return new Response(null, { status: 503 });
  }
}
