import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/** Aceita o fluxo anterior somente enquanto o banco ainda não recebeu a migração da flag. */
export async function readAudienceAgeStatus(supabase: Pick<SupabaseClient<Database>, "rpc">) {
  const { data, error } = await supabase.rpc("audience_age_status");
  if (!error && (data === "off" || data === "verified" || data === "required")) return data;

  // PostgREST usa PGRST202 quando a função não está no cache do esquema.
  if (error?.code !== "PGRST202") return null;
  const flags = await supabase.rpc("get_feature_flags");
  if (flags.error || !flags.data || typeof flags.data !== "object" || Array.isArray(flags.data)) {
    return null;
  }
  return Object.hasOwn(flags.data, "audience_age_verification") ? null : "off";
}
