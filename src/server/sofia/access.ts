import "server-only";
import { cache } from "react";
import { getSessionUser } from "@/server/auth/session";
import { createServiceSupabase } from "@/server/auth/supabase";

export const sofiaConfigured = () =>
  Boolean(
    process.env.DESTINY_AI_API_KEY?.trim() ||
    process.env.AI_GATEWAY_API_KEY?.trim() ||
    process.env.VERCEL_OIDC_TOKEN,
  ) ||
  (process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production");

export const sofiaEnabled = cache(async () => {
  if (!sofiaConfigured()) return false;
  try {
    const { data } = await createServiceSupabase()
      .from("sofia_config")
      .select("enabled")
      .maybeSingle();
    return data?.enabled === true;
  } catch {
    return false;
  }
});

export async function userForSofia() {
  const user = await getSessionUser();
  if (!user) return { status: 401 } as const;
  if (
    user.status !== "active" ||
    !user.roles.some((role) => role === "creator" || role === "fan") ||
    (user.hasMfaFactor && user.aal !== "aal2")
  ) {
    return { status: 403 } as const;
  }
  return { user } as const;
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === (request.headers.get("host") ?? new URL(request.url).host);
  } catch {
    return false;
  }
}
