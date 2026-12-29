import "server-only";
import type { PostMedia } from "@/features/content/queries";
import type { createServerSupabase } from "@/server/auth/supabase";
import { PLATFORM_MEDIA_BUCKET, platformMediaSchema } from "./platform-post-media";

import { after, PAGE_SIZE, type Position } from "@/features/content/feed-pagination";
type Client = Awaited<ReturnType<typeof createServerSupabase>>;
export async function getPlatformCandidates(supabase: Client, position?: Position) {
  function query<T extends string>(columns: T) {
    const q = supabase
      .from("platform_feed_posts")
      .select(columns)
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .order("id")
      .limit(PAGE_SIZE + 1);
    return position ? q.or(after(position)) : q;
  }
  const { data, error } = await query("id, title, body, published_at, media");
  // Compatibilidade com a versão anterior à migração de mídia.
  const legacy = error?.code === "42703" ? await query("id, title, body, published_at") : null;
  if (legacy ? legacy.error : error) throw legacy?.error ?? error;
  const rows = legacy ? (legacy.data ?? []).map((post) => ({ ...post, media: [] })) : (data ?? []);
  return rows.map((post) => ({
    ...post,
    media: platformMediaSchema.safeParse(post.media).data ?? [],
  }));
}
export async function attachPlatformMedia(
  supabase: Client,
  posts: Awaited<ReturnType<typeof getPlatformCandidates>>,
) {
  const paths = [
    ...new Set(
      posts.flatMap(({ media }) =>
        media.flatMap(({ path, poster }) => (poster ? [path, poster] : [path])),
      ),
    ),
  ];
  const { data: signed } = paths.length
    ? await supabase.storage.from(PLATFORM_MEDIA_BUCKET).createSignedUrls(paths, 600)
    : { data: [] };
  const urls = new Map((signed ?? []).map(({ path, signedUrl }) => [path, signedUrl]));

  return posts.map((post) => ({
    ...post,
    media: post.media.flatMap(({ kind, path, poster }): PostMedia[] => {
      const url = urls.get(path);
      if (!url) return [];
      return [
        {
          kind,
          url,
          posterUrl: poster ? (urls.get(poster) ?? null) : null,
          width: null,
          height: null,
          duration: null,
        },
      ];
    }),
  }));
}
