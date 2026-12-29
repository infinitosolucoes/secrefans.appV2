import "server-only";
import type { PostMedia } from "@/features/content/queries";
import type { createServerSupabase } from "@/server/auth/supabase";
import { PLATFORM_MEDIA_BUCKET, platformMediaSchema } from "./platform-post-media";

export async function getPlatformFeed(supabase: Awaited<ReturnType<typeof createServerSupabase>>) {
  const { data, error } = await supabase
    .from("platform_feed_posts")
    .select("id, title, body, published_at, media")
    .order("published_at", { ascending: false })
    .order("id")
    .limit(20);

  // Permite ler os comunicados existentes enquanto a migração de mídia não foi aplicada.
  const legacy = error?.code === "42703"
    ? await supabase
        .from("platform_feed_posts")
        .select("id, title, body, published_at")
        .order("published_at", { ascending: false })
        .order("id")
        .limit(20)
    : null;
  const rows = legacy ? (legacy.data ?? []).map((post) => ({ ...post, media: [] })) : data ?? [];
  const posts = rows.map((post) => ({
    ...post,
    media: platformMediaSchema.safeParse(post.media).data ?? [],
  }));
  const paths = [...new Set(
    posts.flatMap(({ media }) => media.flatMap(({ path, poster }) => poster ? [path, poster] : [path])),
  )];
  const { data: signed } = paths.length
    ? await supabase.storage.from(PLATFORM_MEDIA_BUCKET).createSignedUrls(paths, 600)
    : { data: [] };
  const urls = new Map((signed ?? []).map(({ path, signedUrl }) => [path, signedUrl]));

  return posts.map((post) => ({
    ...post,
    media: post.media.flatMap(({ kind, path, poster }): PostMedia[] => {
      const url = urls.get(path);
      if (!url) return [];
      return [{
        kind,
        url,
        posterUrl: poster ? urls.get(poster) ?? null : null,
        width: null,
        height: null,
        duration: null,
      }];
    }),
  }));
}
