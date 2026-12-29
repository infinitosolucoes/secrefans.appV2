"use server";
import { ads, guard, audit, live } from "./server";
import { hash, viewer } from "./analytics";
import { requireUser } from "@/server/auth/session";
export async function track(token: string, event: string) {
  guard();
  const [item, bid, kind, version, time, sig] = token.split("."),
    { visitor, uid } = await viewer();
  if (
    !item ||
    !bid ||
    !version ||
    !sig ||
    sig !== hash([item, bid, kind, version, time].join(".") + visitor) ||
    Date.now() - Number(time) > 3600000
  )
    return false;
  const db = ads();
  if (kind === "ad" && !live()) return false;
  if (event === "hide" || event === "report") {
    const user = await requireUser();
    await audit(user.id, bid, event, item);
    return true;
  }
  if (event === "save" || event === "remove") {
    const user = await requireUser();
    if (event === "remove") {
      await db
        .from("shop_favorites")
        .delete()
        .eq("target", item)
        .eq("user_id", user.id)
        .throwOnError();
      return true;
    }
    await db.from("shop_favorites").upsert({ user_id: user.id, target: item }).throwOnError();
  }
  if (!["click", "whatsapp", "view", "copy", "save"].includes(event)) return false;
  const { data: b } = await db
    .from("businesses")
    .select("owner_id")
    .eq("id", bid)
    .eq("status", "approved")
    .single();
  if (!b || uid === b.owner_id) return event === "save";
  const { data } = await db.rpc("ad_track", { bid, item, who: visitor, event, version });
  return !!data;
}
