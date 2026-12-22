import { createHash, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { createServiceSupabase } from "@/server/auth/supabase";
import { domainCandidates } from "@/server/security/domainCandidates";
import { signal } from "@/server/security/signals";
import { upstashFromEnv, upstashHit } from "@/server/security/rateLimit";

const hash = (s: string) => createHash("sha256").update(s).digest();
const result = (status: number) => Response.json({ ok: status === 200 }, { status });

export async function GET(request: Request) {
  const secret = serverEnv().CRON_SECRET;
  if (
    !secret ||
    !timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash("Bearer " + secret))
  ) {
    return result(401);
  }
  const db = createServiceSupabase();
  const { error } = await db.rpc("sf_security_maintenance");
  let listFailed = false;
  try {
    const staged = await db.rpc("sf_stage_domains", { p_domains: await domainCandidates() });
    if (staged.error) throw new Error();
  } catch {
    listFailed = true;
    await signal("domain_update_failed");
  }
  const redis = upstashFromEnv();
  try {
    if (!redis) throw new Error();
    await upstashHit(redis, "security:health", 100, 60000);
  } catch {
    await signal("redis_down");
    return result(503);
  }
  return result(error || listFailed ? 503 : 200);
}

// No bucket or filename is accepted from the request. Each grant is single use.
export async function POST(request: Request) {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return result(401);
  const db = createServiceSupabase();
  const { data, error } = await db.rpc("sf_claim_disposal", {
    p_hash: hash(token).toString("hex"),
  });
  if (error) return result(503);
  if (!data?.length) return result(403);
  try {
    const paths = data.map((row) => row.path);
    if (paths.some((path) => !/^[a-f0-9-]{36}\/[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(path)))
      throw new Error();
    const removed = await db.storage.from("verification-documents").remove(paths);
    if (removed.error || removed.data?.length !== paths.length) throw new Error();
    const maintenance = await db.rpc("sf_security_maintenance");
    if (maintenance.error) throw new Error();
    return result(200);
  } catch {
    await signal("disposal_failed");
    return result(503);
  }
}
