import { createHash, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { createServiceSupabase } from "@/server/auth/supabase";
import { reportError } from "@/server/monitoring";

const hash = (value: string) => createHash("sha256").update(value).digest();

export async function GET(request: Request) {
  const secret = serverEnv().CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(hash(auth), hash(`Bearer ${secret}`))) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const { error } = await createServiceSupabase().rpc("sofia_cleanup");
  if (error) reportError("cron.sofia", new Error("Sofia cleanup failed"));
  return Response.json({ ok: !error }, { status: error ? 503 : 200 });
}
