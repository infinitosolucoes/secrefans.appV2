import { readAudienceAgeStatus } from "@/features/age-gate/status";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cookies } from "next/headers";
import { AGE_COOKIE } from "@/features/age-gate/constants";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";
import { AVATAR_BUCKET, BANNER_BUCKET, PACKAGE_COVER_BUCKET } from "@/features/content/constants";

const buckets = new Set([AVATAR_BUCKET, BANNER_BUCKET, PACKAGE_COVER_BUCKET]);
const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const imageTypes = new Set(["image/webp", "image/jpeg", "image/png"]);
const heroImages = new Set(["reel-1.webp", "reel-2.webp", "reel-3.webp"]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ bucket: string; path: string[] }> },
) {
  const { bucket, path } = await params;
  if (
    (bucket !== "hero" && !buckets.has(bucket)) ||
    path.length > 5 ||
    !path.every((part) => /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,100}$/.test(part))
  ) {
    return new Response(null, { status: 404, headers: responseHeaders });
  }
  const supabase = await createServerSupabase();
  const state = await readAudienceAgeStatus(supabase);
  if (state !== "off" && state !== "verified") {
    return new Response(null, { status: 404, headers: responseHeaders });
  }
  if (bucket === "hero") {
    const [name] = path;
    const allowed = state === "verified" || (await cookies()).has(AGE_COOKIE);
    if (!allowed || !name || path.length !== 1 || !heroImages.has(name)) {
      return new Response(null, { status: 404, headers: responseHeaders });
    }
    const file = await readFile(join(process.cwd(), "src/server/age-verification/hero", name));
    return new Response(new Uint8Array(file), {
      headers: { ...responseHeaders, "Content-Type": "image/webp" },
    });
  }
  const { data } = await createServiceSupabase().storage.from(bucket).download(path.join("/"));
  if (!data || !imageTypes.has(data.type)) {
    return new Response(null, { status: 404, headers: responseHeaders });
  }
  return new Response(data, { headers: { ...responseHeaders, "Content-Type": data.type } });
}
