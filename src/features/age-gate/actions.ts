"use server";

import { readAudienceAgeStatus } from "@/features/age-gate/status";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { AGE_COOKIE, AGE_COOKIE_MAX_AGE, ageGateUrl, safeAgeReturn } from "./constants";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";
import { clientIp, hitRateLimit } from "@/server/security/rateLimit";
import {
  AGE_PROOF_COOKIE,
  AGE_PROOF_COOKIE_OPTIONS,
  currentAgeCheckId,
} from "@/server/age-verification/proof";
import {
  createYotiSession,
  yotiConfiguration,
  yotiSessionUrl,
} from "@/server/age-verification/yoti";

export async function confirmAgeAction(formData: FormData) {
  const next = safeAgeReturn(String(formData.get("next") ?? ""), "/");
  const mode = await readAudienceAgeStatus(await createServerSupabase());
  if (mode !== "off") redirect(ageGateUrl(next));
  const store = await cookies();
  store.set(AGE_COOKIE, "1", {
    ...AGE_PROOF_COOKIE_OPTIONS,
    maxAge: AGE_COOKIE_MAX_AGE,
  });
  redirect(next);
}

export async function startAgeVerificationAction(formData: FormData) {
  const supabase = await createServerSupabase();
  const [
    mode,
    {
      data: { user },
    },
  ] = await Promise.all([readAudienceAgeStatus(supabase), supabase.auth.getUser()]);
  const requested = safeAgeReturn(String(formData.get("next") ?? ""));
  const next = user || requested.startsWith("/criar-conta") ? requested : "/criar-conta";
  if (mode === "verified") redirect(next);
  const config = yotiConfiguration((await headers()).get("host"));
  if (mode !== "required" || !config) redirect(ageGateUrl(next, "indisponivel"));

  const db = createServiceSupabase();
  const userId = user?.id ?? null;
  const previous = await currentAgeCheckId();
  if (previous) {
    const { data: check } = await db
      .from("audience_age_checks")
      .select("user_id, provider_session, verified_at")
      .eq("id", previous)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (check?.user_id === userId && check.verified_at) redirect(next);
    if (check?.user_id === userId && check.provider_session) {
      redirect(yotiSessionUrl(config, check.provider_session).href);
    }
  }
  const ip = await clientIp();
  const rate = await hitRateLimit("age_verification", "ip:" + ip);
  if (!rate.allowed) redirect(ageGateUrl(next, "limite"));
  if (userId) {
    const accountRate = await hitRateLimit("age_verification", "user:" + userId);
    if (!accountRate.allowed) redirect(ageGateUrl(next, "limite"));
  }

  let providerSession: Awaited<ReturnType<typeof createYotiSession>>;
  try {
    providerSession = await createYotiSession(config, crypto.randomUUID());
  } catch {
    redirect(ageGateUrl(next, "indisponivel"));
  }
  const { data: check } = await db
    .from("audience_age_checks")
    .insert({
      user_id: userId,
      provider_session: providerSession.id,
      expires_at: providerSession.expiresAt.toISOString(),
      return_path: next,
    })
    .select("id")
    .single();
  if (!check) redirect(ageGateUrl(next, "indisponivel"));

  (await cookies()).set(AGE_PROOF_COOKIE, check.id, {
    ...AGE_PROOF_COOKIE_OPTIONS,
    maxAge: 35 * 60,
  });
  redirect(yotiSessionUrl(config, providerSession.id).href);
}
