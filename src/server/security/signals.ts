import "server-only";
import type { RedisReason } from "./redisDiagnostics";
import { createHmac } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { createServiceSupabase } from "@/server/auth/supabase";
import { reportError } from "@/server/monitoring";

type Event =
  | "signup"
  | "login_failed"
  | `redis_down_${RedisReason}`
  | "auth_limit"
  | "disposal_failed"
  | "domain_update_failed";
export async function signal(kind: Event, ip?: string) {
  try {
    if (ip === "unknown") return;
    const subject = ip
      ? createHmac("sha256", serverEnv().SUPABASE_SERVICE_ROLE_KEY)
          .update("security-ip:" + new Date().toISOString().slice(0, 10) + ":" + ip)
          .digest("hex")
          .slice(0, 16)
      : "system";
    const { error } = await createServiceSupabase()
      .rpc("sf_security_signal", { p_kind: kind, p_subject: subject })
      .abortSignal(AbortSignal.timeout(1800));
    if (error) throw new Error();
  } catch {
    reportError("security.signal", new Error("Falha ao registrar alerta"), { kind });
  }
}

let nextReport = 0;
let previousReason: RedisReason | null = null;
export async function redisUnavailable(reason: RedisReason) {
  if (reason === previousReason && Date.now() < nextReport) return;
  previousReason = reason;
  nextReport = Date.now() + 60_000;
  reportError("security.redis", new Error("Limite de tentativas em memória local"), { reason });
  await signal(`redis_down_${reason}`);
}
