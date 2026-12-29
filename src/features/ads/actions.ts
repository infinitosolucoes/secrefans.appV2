"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ads, audit, owner, staff, guard } from "./server";
import { destination, validCnpj, regions, categories, durations, today } from "./model";
import { adsProvider, book, canManagePayments } from "./billing";
import { createServiceSupabase } from "@/server/auth/supabase";
import { requireUser } from "@/server/auth/session";
import { z } from "zod";

function read(f: FormData) {
  const val = (key: string) => String(f.get(key) ?? "").trim();
  const req = (key: string, max = 160) => z.string().min(1).max(max).parse(val(key));
  const num = (key: string, max = 10000000) =>
    z.coerce.number().int().min(0).max(max).parse(req(key));
  return { val, req, num };
}
async function upload(f: FormData, key: string, uid: string, old = "") {
  const file = f.get(key);
  if (!(file instanceof File) || !file.size) return old;
  const doc = key === "document";
  if (file.size > 900000) throw Error();
  const bytes = Buffer.from(await file.arrayBuffer());
  const type =
    bytes.subarray(0, 3).toString("hex") === "ffd8ff"
      ? "image/jpeg"
      : bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        ? "image/png"
        : bytes.toString("ascii", 8, 12) === "WEBP"
          ? "image/webp"
          : doc && bytes.toString("ascii", 0, 5) === "%PDF-"
            ? "application/pdf"
            : "";
  if (!type || type !== file.type) throw Error();
  const path = uid + "/" + crypto.randomUUID();
  const { error } = await ads()
    .storage.from(doc ? "business-private" : "business-media")
    .upload(path, bytes, { contentType: type });
  if (error) throw error;
  return path;
}
export async function manage(f: FormData) {
  const { user, b } = await owner(),
    db = ads(),
    { val, req, num } = read(f),
    op = val("op"),
    id = val("id");
  let page = "/empresa";
  try {
    if (b?.status === "suspended" && op !== "cancel") throw Error();
    if (op === "profile") {
      const cnpj = req("cnpj").replace(/\D/g, ""),
        slug = z
          .string()
          .regex(/^[a-z0-9-]{3,48}$/)
          .parse(val("slug")),
        phone = req("phone").replace(/\D/g, ""),
        site = destination(val("site"));
      if (
        !validCnpj(cnpj) ||
        !/^55\d{10,11}$/.test(phone) ||
        !categories.includes(val("category")) ||
        !regions.includes(val("region")) ||
        !val("terms") ||
        (val("site") && !site) ||
        (b?.customer && cnpj !== b.cnpj)
      )
        throw Error();
      const document = await upload(f, "document", user.id, b?.document);
      if (!document) throw Error();
      const row = {
        owner_id: user.id,
        name: req("name", 70),
        legal: req("legal"),
        slug,
        contact: req("contact"),
        cnpj,
        phone,
        site,
        region: req("region"),
        category: req("category"),
        bio: val("bio").slice(0, 600),
        document,
        logo: await upload(f, "logo", user.id, b?.logo),
        cover: await upload(f, "cover", user.id, b?.cover),
        storefront: f.has("storefront"),
        status: "pending",
        note: "",
      };
      const { data } = await (
        b
          ? db.from("businesses").update(row).eq("id", b.id).neq("status", "suspended")
          : db.from("businesses").insert(row)
      )
        .select()
        .single()
        .throwOnError();
      await audit(user.id, data!.id, "Cadastro enviado", "Termos comerciais v1");
    } else {
      if (!b) throw Error();
      if (op === "item") {
        const kind = z.enum(["coupon", "product"]).parse(val("kind")),
          url = destination(val("url") || b.site || "https://wa.me/" + b.phone);
        if (
          !url ||
          (url !== "https://wa.me/" + b.phone &&
            (!b.site || new URL(url).origin !== new URL(b.site).origin))
        )
          throw Error();
        const ends = val("ends") ? new Date(val("ends") + "T23:59:59-03:00").toISOString() : null;
        if (kind === "coupon" && (!ends || Date.parse(ends) < Date.now())) throw Error();
        await db
          .from("shop_items")
          .insert({
            business_id: b.id,
            kind,
            title: req("title"),
            description: req("description", 600),
            url,
            price: kind === "product" ? num("price") : 0,
            code: kind === "coupon" ? req("code", 40) : "",
            ends,
            image: await upload(f, "image", user.id),
          })
          .throwOnError();
        page = "/empresa/produtos";
      } else if (op === "archive") {
        await db
          .from("shop_items")
          .update({ active: false })
          .eq("business_id", b.id)
          .eq("id", id)
          .throwOnError();
        page = "/empresa/produtos";
      } else if (op === "campaign") {
        const url = destination(req("url", 1500)),
          starts = z.iso.date().parse(val("starts")),
          days = num("days"),
          hour_from = num("hour_from", 23),
          hour_to = num("hour_to", 24),
          weekdays = f.getAll("weekdays").map(Number);
        const region = val("region"),
          context = val("context"),
          device = val("device");
        if (
          !url ||
          starts < today() ||
          !durations.includes(days) ||
          hour_from >= hour_to ||
          !weekdays.length ||
          !weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) ||
          (region && !regions.includes(region)) ||
          (context && !categories.includes(context)) ||
          !["", "mobile", "desktop"].includes(device)
        )
          throw Error();
        const { data: r } = await db
          .from("ad_rates")
          .select()
          .eq("id", req("slot"))
          .eq("enabled", true)
          .eq("products", 0)
          .single();
        if (!r || (context && !["shopping", "store", "product", "coupon"].includes(r.id)))
          throw Error();
        const image = await upload(f, "image", user.id);
        await db
          .from("ad_campaigns")
          .insert({
            business_id: b.id,
            title: req("title", 100),
            alternate: val("alternate").slice(0, 100),
            image,
            url,
            slot: r.id,
            starts,
            days,
            hour_from,
            hour_to,
            weekdays,
            region,
            context,
            device,
          })
          .throwOnError();
        page = "/empresa/campanhas";
      } else if (op === "pause" || op === "resume") {
        await db
          .from("ad_campaigns")
          .update({ status: op === "pause" ? "paused" : "approved" })
          .eq("business_id", b.id)
          .eq("id", id)
          .eq("status", op === "pause" ? "approved" : "paused")
          .throwOnError();
        page = "/empresa/campanhas";
      } else if (op === "book" && b.status === "approved") {
        const method = req("method");
        await book(b, req("rate"), id || null, method);
        page = method === "free" ? "/empresa/campanhas" : "/empresa/financeiro";
      } else if (op === "cancel" && canManagePayments()) {
        const { data: o } = await db
          .from("ad_orders")
          .select()
          .eq("business_id", b.id)
          .eq("id", id)
          .single();
        if (!o?.subscription || o.canceled) throw Error();
        await adsProvider().cancelSubscription(o.subscription);
        await db
          .from("ad_orders")
          .update({ canceled: true })
          .eq("business_id", b.id)
          .eq("subscription", o.subscription)
          .throwOnError();
        page = "/empresa/financeiro";
      } else if (op === "partner" && b.status === "approved") {
        const s = createServiceSupabase();
        const { data: p } = await s
          .from("profiles")
          .select("id")
          .eq("handle", req("handle").replace(/^@/, ""))
          .eq("status", "active")
          .single();
        if (!p) throw Error();
        await s
          .from("user_roles")
          .select("role")
          .eq("role", "creator")
          .eq("user_id", p.id)
          .single()
          .throwOnError();
        await db
          .from("ad_partnerships")
          .insert({ business_id: b.id, creator: p.id, proposal: req("proposal", 600) })
          .throwOnError();
        page = "/empresa/parcerias";
      } else throw Error();
    }
  } catch {
    redirect("/empresa?erro=" + encodeURIComponent(op));
  }
  revalidatePath("/empresa", "layout");
  redirect(page + "?ok=1");
}
export async function moderate(f: FormData) {
  const u = await staff(),
    db = ads(),
    { req, val, num } = read(f),
    op = req("op"),
    id = req("id");
  let bid: string | null = null,
    detail = id;
  try {
    if (op === "rate") {
      const { data: r } = await db.from("ad_rates").select().eq("id", id).single().throwOnError();
      const prices = r!.prices.map((_, i) => (id === "free" ? 0 : Math.max(500, num("price" + i))));
      const update = {
        prices,
        capacity: Math.max(1, num("capacity", 100)),
        enabled: id === "free" || f.has("enabled"),
        ...(r!.products
          ? {
              products: Math.max(1, num("products", 500)),
              coupons: num("coupons", 100),
              credit: num("credit"),
              discount: num("discount", 90),
            }
          : {}),
      };
      await db.from("ad_rates").update(update).eq("id", id).throwOnError();
      detail += " " + JSON.stringify({ before: r, after: update });
    } else if (op === "refund" && canManagePayments()) {
      const { data: o } = await db
        .from("ad_orders")
        .select()
        .eq("id", id)
        .in("status", ["paid", "review"])
        .single();
      if (!o?.charge) throw Error();
      await adsProvider().refund(o.charge, req("note"));
      bid = o.business_id;
    } else {
      const status = z.enum(["approved", "rejected", "suspended"]).parse(val("decision")),
        note = status === "approved" ? "" : req("note", 500);
      if (op === "business") {
        await db
          .from("businesses")
          .update({ status, note })
          .eq("id", id)
          .select()
          .single()
          .throwOnError();
        bid = id;
      } else if (op === "campaign") {
        const { data } = await db
          .from("ad_campaigns")
          .update({ status, note })
          .eq("id", id)
          .select()
          .single()
          .throwOnError();
        bid = data!.business_id;
      } else throw Error();
      detail += " " + status + " " + note;
    }
    await audit(u.id, bid, op, detail);
  } catch {
    redirect("/super-admin/publicidade?erro=1");
  }
  revalidatePath("/super-admin/publicidade");
}
export async function respond(f: FormData) {
  guard();
  const u = await requireUser();
  await ads()
    .from("ad_partnerships")
    .update({ status: z.enum(["accepted", "declined"]).parse(f.get("decision")) })
    .eq("creator", u.id)
    .eq("id", String(f.get("id")))
    .eq("status", "pending")
    .throwOnError();
  revalidatePath("/empresa/parcerias");
}
export async function setRegion(f: FormData) {
  guard();
  const value = String(f.get("region"));
  (await cookies()).set("sf_region", regions.includes(value) ? value : "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 2592000,
  });
  revalidatePath("/lojas");
}
