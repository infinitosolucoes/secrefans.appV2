import "server-only";
import { cookies } from "next/headers";
import { UUID_RE } from "@/features/content/constants";
import { createServiceSupabase } from "@/server/auth/supabase";

export const AGE_PROOF_COOKIE = "sf_age_check";
export const AGE_PROOF_COOKIE_OPTIONS = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
export const SIGNUP_PROOF_MS = 20 * 60 * 1000;
export const VERIFIED_PROOF_MS = 180 * 24 * 60 * 60 * 1000;

export async function currentAgeCheckId() {
  const value = (await cookies()).get(AGE_PROOF_COOKIE)?.value;
  return value && UUID_RE.test(value) ? value : null;
}

export async function approvedSignupProof() {
  const id = await currentAgeCheckId();
  if (!id) return null;
  const { data } = await createServiceSupabase()
    .from("audience_age_checks")
    .select("id")
    .eq("id", id)
    .is("user_id", null)
    .not("verified_at", "is", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return data?.id ?? null;
}
