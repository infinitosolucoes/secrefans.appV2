import "server-only";
import { cookies, headers } from "next/headers";
import { createHmac } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { getSessionUser } from "@/server/auth/session";
import { ads, live } from "./server";
import { eligible } from "./model";
import { cache } from "react";
export const hash = (s: string) =>
  createHmac("sha256", serverEnv().SUPABASE_SERVICE_ROLE_KEY)
    .update("ads:" + s)
    .digest("hex");
export const viewer = cache(async () => {
  const jar = await cookies(),
    u = await getSessionUser();
  return {
    visitor: hash(u?.id || jar.get("sf_visit")?.value || "unknown"),
    uid: u?.id,
    region: jar.get("sf_region")?.value || "",
    device: /Android|Mobile/i.test((await headers()).get("user-agent") || "")
      ? "mobile"
      : "desktop",
  };
});
export const inventory = cache(async (context: string) => {
  if (!live()) return [];
  const { visitor, region, device, uid } = await viewer(),
    db = ads();
  const [{ data: cs }, { data: orders }, { data: stores }, { data: slots }, { data: seen }] =
    await Promise.all([
      db
        .from("ad_campaigns")
        .select()
        .eq("status", "approved")
        .gte("starts", new Date(Date.now() - 32 * 86400000).toISOString().slice(0, 10)),
      db
        .from("ad_orders")
        .select("campaign_id")
        .eq("status", "paid")
        .not("campaign_id", "is", null)
        .order("paid_at", { ascending: false }),
      db.from("businesses").select("id,name,owner_id").eq("status", "approved"),
      db.from("ad_rates").select("id").eq("enabled", true),
      db
        .from("ad_events")
        .select("target")
        .eq("visitor", visitor)
        .eq("kind", "view")
        .gt("created_at", new Date(Date.now() - 86400000).toISOString()),
    ]);
  if (!seen) return [];
  return (cs ?? []).flatMap((c) => {
    const b = stores?.find((s) => s.id === c.business_id);
    if (
      !b ||
      b.owner_id === uid ||
      !eligible(c, region, context, device) ||
      !slots?.some((s) => s.id === c.slot) ||
      !orders?.some((o) => o.campaign_id === c.id) ||
      seen.filter((e) => e.target === c.id).length >= 3
    )
      return [];
    const variant = c.alternate && parseInt(hash(visitor + c.id)[0]!, 16) % 2 ? "B" : "A";
    return [{ ...c, variant, brand: b.name }];
  });
});
export async function ticket(target: string, bid: string, kind: string, variant = "A") {
  const { visitor } = await viewer();
  const body = [target, bid, kind, variant, Date.now()].join(".");
  return body + "." + hash(body + visitor);
}
