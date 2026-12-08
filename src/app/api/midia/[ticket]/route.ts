import { readAudienceAgeStatus } from "@/features/age-gate/status";
import { POST_MEDIA_BUCKET } from "@/features/content/constants";
import { openMediaTicket } from "@/server/age-verification/media";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";

const mimeTypes = new Set(["image/webp", "image/png", "image/jpeg", "video/mp4"]);
const responseHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const unavailable = () => new Response(null, { status: 404, headers: responseHeaders });

export async function GET(request: Request, { params }: { params: Promise<{ ticket: string }> }) {
  const { ticket } = await params;
  const supabase = await createServerSupabase();
  const [
    ageState,
    {
      data: { user },
    },
  ] = await Promise.all([readAudienceAgeStatus(supabase), supabase.auth.getUser()]);
  if (ageState !== "verified" || !user) return unavailable();
  const path = openMediaTicket(ticket, user.id);
  if (!path) return unavailable();

  const { data } = await createServiceSupabase()
    .storage.from(POST_MEDIA_BUCKET)
    .createSignedUrl(path, 60);
  if (!data) return unavailable();
  const range = request.headers.get("range");
  if (range && !/^bytes=(?:[0-9]{1,16}-[0-9]{0,16}|-[0-9]{1,16})$/.test(range)) {
    return new Response(null, { status: 416, headers: responseHeaders });
  }
  const upstream = await fetch(data.signedUrl, {
    cache: "no-store",
    redirect: "error",
    signal: request.signal,
    headers: range ? { Range: range } : undefined,
  });
  const mime = upstream.headers.get("content-type")?.split(";")[0] ?? "";
  if ((!upstream.ok && upstream.status !== 416) || (upstream.ok && !mimeTypes.has(mime))) {
    await upstream.body?.cancel();
    return unavailable();
  }
  const headers = new Headers(responseHeaders);
  for (const name of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
