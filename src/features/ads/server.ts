import "server-only";
import { serviceFor } from "@/server/auth/supabase";
import { requireUser, requireRole } from "@/server/auth/session";
import { notFound } from "next/navigation";
import { cache } from "react";
import { shopping, type AdsDB } from "./model";
import { serverEnv } from "@/lib/env.server";

// The two deployments share Auth. Commercial tables, RPCs and files do not.
type Commercial = AdsDB["public"];
export function ads() {
  const db = serviceFor<AdsDB>();
  const production = serverEnv().APP_STAGE === "producao";
  // Both sets of tables and RPCs have identical types.
  const physical = <T extends string>(key: T) => (production ? `prd_${key}` : key) as T;
  return {
    from: <K extends keyof Commercial["Tables"]>(key: K) => db.from(physical(key)),
    rpc: <K extends keyof Commercial["Functions"]>(
      key: K, args: Commercial["Functions"][K]["Args"],
    ) => db.rpc(physical(key), args),
    storage: {
      from: (bucket: "business-private" | "business-media") =>
        db.storage.from(production ? `prd-${bucket}` : bucket),
    },
  };
}
export function guard() {
  if (!shopping) notFound();
}
export const owner = cache(async () => {
  guard();
  const user = await requireUser("/empresa");
  const { data: b, error } = await ads()
    .from("businesses")
    .select()
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) throw Error("Cadastro comercial indisponível");
  return { user, b };
});
export async function staff() {
  guard();
  const user = await requireRole(["super_admin"]);
  if (user.aal !== "aal2") notFound();
  return user;
}
export const media = cache(async (path: string, privateDoc = false) => {
  if (!path) return "";
  const { data } = await ads()
    .storage.from(privateDoc ? "business-private" : "business-media")
    .createSignedUrl(path, privateDoc ? 120 : 3600);
  return data?.signedUrl || "";
});
export const rates = cache(
  async () => (await ads().from("ad_rates").select().order("credit")).data ?? [],
);
export const live = () => shopping && process.env.ADS_ENABLED === "true";
export async function audit(actor: string, bid: string | null, action: string, detail: string) {
  const { error } = await ads().from("ad_log").insert({ actor, business_id: bid, action, detail });
  if (error) throw Error("Falha de auditoria");
}
