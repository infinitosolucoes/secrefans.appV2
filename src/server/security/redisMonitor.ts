import "server-only";
import { createServiceSupabase } from "@/server/auth/supabase";
import { probeRedis } from "@/server/security/rateLimit";

export async function observeRedis() {
  const reason = await probeRedis();
  const checkedAt = new Date().toISOString();
  const result = { reason, checkedAt };
  if (process.env.VERCEL_ENV !== "production")
    return { ...result, recoveredAt: null, history: false };
  try {
    const { data, error } = await createServiceSupabase()
      .rpc("sf_redis_observe", { p_reason: reason ?? "ok" })
      .abortSignal(AbortSignal.timeout(1800));
    if (!error) return { ...result, recoveredAt: data, history: true };
  } catch {
    // O diagnóstico ao vivo continua disponível mesmo sem o histórico.
  }
  return { ...result, recoveredAt: null, history: false };
}
