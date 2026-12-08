import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { ageGateUrl, safeAgeReturn } from "@/features/age-gate/constants";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";
import {
  AGE_PROOF_COOKIE,
  AGE_PROOF_COOKIE_OPTIONS,
  currentAgeCheckId,
  SIGNUP_PROOF_MS,
  VERIFIED_PROOF_MS,
} from "@/server/age-verification/proof";
import { fetchYotiResult, yotiConfiguration } from "@/server/age-verification/yoti";

export async function GET(request: NextRequest) {
  const redirectTo = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.nextUrl.origin));
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };

  const id = await currentAgeCheckId();
  const config = yotiConfiguration(request.headers.get("host"));
  if (!id || !config) return redirectTo(ageGateUrl("/inicio", "indisponivel"));

  const session = await createServerSupabase();
  const {
    data: { user },
  } = await session.auth.getUser();
  const db = createServiceSupabase();
  const { data: check, error } = await db
    .from("audience_age_checks")
    .select("user_id, provider_session, return_path, verified_at")
    .eq("id", id)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) return redirectTo(ageGateUrl("/inicio", "indisponivel"));
  if (!check || check.user_id !== (user?.id ?? null)) {
    return redirectTo(ageGateUrl("/inicio", "expirada"));
  }

  const next = safeAgeReturn(check.return_path);
  if (check.verified_at) return redirectTo(next);
  if (request.nextUrl.searchParams.get("cancelar") === "1") {
    await db.from("audience_age_checks").delete().eq("id", id).is("verified_at", null);
    (await cookies()).delete(AGE_PROOF_COOKIE);
    return redirectTo(ageGateUrl(next, "cancelada"));
  }
  if (
    !check.provider_session ||
    request.nextUrl.searchParams.get("sessionId") !== check.provider_session
  ) {
    return redirectTo(ageGateUrl(next, "expirada"));
  }

  let result: Awaited<ReturnType<typeof fetchYotiResult>>;
  try {
    result = await fetchYotiResult(config, check.provider_session);
  } catch {
    return redirectTo(ageGateUrl(next, "indisponivel"));
  }
  if (result === "pending") return redirectTo(ageGateUrl(next, "pendente"));
  if (result !== "verified") {
    const { data: removed } = await db
      .from("audience_age_checks")
      .delete()
      .eq("id", id)
      .eq("provider_session", check.provider_session)
      .is("verified_at", null)
      .select("id")
      .maybeSingle();
    if (removed) (await cookies()).delete(AGE_PROOF_COOKIE);
    return redirectTo(ageGateUrl(next, "nao-confirmada"));
  }

  const now = Date.now();
  const { data: approved } = await db
    .from("audience_age_checks")
    .update({
      verified_at: new Date(now).toISOString(),
      expires_at: new Date(now + (user ? VERIFIED_PROOF_MS : SIGNUP_PROOF_MS)).toISOString(),
      provider_session: null,
      ...(user ? { return_path: "/inicio" } : {}),
    })
    .eq("id", id)
    .eq("provider_session", check.provider_session)
    .is("verified_at", null)
    .gt("expires_at", new Date(now).toISOString())
    .select("id")
    .maybeSingle();
  if (!approved) return redirectTo(ageGateUrl(next, "indisponivel"));

  const cookieStore = await cookies();
  if (user) cookieStore.delete(AGE_PROOF_COOKIE);
  else
    cookieStore.set(AGE_PROOF_COOKIE, id, {
      ...AGE_PROOF_COOKIE_OPTIONS,
      maxAge: SIGNUP_PROOF_MS / 1000,
    });
  return redirectTo(next);
}
