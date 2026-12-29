import { z } from "zod";
import { createServerSupabase } from "@/server/auth/supabase";
import { bannerPath } from "@/features/events/model";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ owner: string; id: string }> },
) {
  const { owner, id } = await params;
  if (![owner, id].every((key) => z.uuid().safeParse(key).success))
    return new Response(null, { status: 404 });
  const client = await createServerSupabase();
  const { data } = await client.storage.from("event-banners").download(bannerPath(owner, id));
  if (!data) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=60" },
  });
}
