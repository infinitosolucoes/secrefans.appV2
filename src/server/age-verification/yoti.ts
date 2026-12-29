import "server-only";
import { z } from "zod";

const origin = "https://age.yoti.com";
const lifetime = 15 * 60;
const status = z.object({
  id: z.uuid(),
  type: z.literal("OVER"),
  status: z.string(),
  method: z.string().optional(),
  result: z.boolean().optional(),
  age: z.number().optional(),
});

export function yotiConfiguration(host: string | null) {
  const sdkId = process.env.YOTI_AGE_SDK_ID;
  const token = process.env.YOTI_AGE_API_TOKEN;
  const callbackOrigin = process.env.YOTI_AGE_CALLBACK_ORIGIN;
  if (!sdkId || !token || !callbackOrigin) return null;
  try {
    const url = new URL(callbackOrigin);
    if (url.protocol !== "https:" || url.host !== host || url.origin !== callbackOrigin)
      return null;
    return { sdkId, token, callbackOrigin };
  } catch {
    return null;
  }
}

type Configuration = NonNullable<ReturnType<typeof yotiConfiguration>>;

function request(config: Configuration, path: string, body?: object) {
  return fetch(new URL(path, origin), {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + config.token,
      "Yoti-Sdk-Id": config.sdkId,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
}

export async function createYotiSession(config: Configuration, reference: string) {
  const response = await request(config, "/api/v1/sessions", {
    type: "OVER",
    ttl: lifetime,
    doc_scan: {
      allowed: true,
      threshold: 18,
      level: "PASSIVE",
      authenticity: "AUTO",
      preset_issuing_country: "BRA",
    },
    age_estimation: { allowed: false },
    digital_id: { allowed: false },
    credit_card: { allowed: false },
    mobile: { allowed: false },
    synchronous_checks: true,
    callback: { auto: true, url: config.callbackOrigin + "/aviso-18/retorno" },
    cancel_url: config.callbackOrigin + "/aviso-18/retorno?cancelar=1",
    reference_id: reference,
  });
  if (!response.ok) throw new Error("Yoti session creation failed");
  const result = z
    .object({ id: z.uuid(), expires_at: z.iso.datetime() })
    .parse(await response.json());
  return {
    id: result.id,
    expiresAt: new Date(Math.min(Date.parse(result.expires_at), Date.now() + lifetime * 1000)),
  };
}

export function yotiSessionUrl(config: Configuration, sessionId: string) {
  const url = new URL(origin);
  url.search = new URLSearchParams({ sessionId, sdkId: config.sdkId, locale: "pt-BR" }).toString();
  return url;
}

export function classifyYotiResult(input: unknown, sessionId: string) {
  const parsed = status.safeParse(input);
  if (!parsed.success || parsed.data.id !== sessionId) return "rejected";
  const result = parsed.data;
  if (["PENDING", "PROCESSING", "IN_PROGRESS"].includes(result.status)) return "pending";
  if (
    result.status === "COMPLETE" &&
    result.method === "DOC_SCAN" &&
    result.result === true &&
    result.age === 18
  )
    return "verified";
  return "rejected";
}

export async function fetchYotiResult(config: Configuration, sessionId: string) {
  const response = await request(config, "/api/v1/sessions/" + sessionId + "/result");
  if (response.status === 404 || response.status === 410) return "rejected";
  if (!response.ok) throw new Error("Yoti result lookup failed");
  return classifyYotiResult(await response.json(), sessionId);
}
