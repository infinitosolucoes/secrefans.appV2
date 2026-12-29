import { afterCreation } from "@/lib/pagination";
import "server-only";
import { after, PAGE_SIZE, type Position } from "./feed-pagination";
import { createServerSupabase } from "@/server/auth/supabase";
import { authorizedMediaUrls } from "@/server/age-verification/media";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import type { PostVisibility } from "./constants";

/** Validade das URLs assinadas de mídia (segundos). */
const SIGNED_URL_TTL = 600;

export interface PostMedia {
  kind: "image" | "video";
  url: string;
  posterUrl: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
}

export interface FeedPost {
  id: string;
  creatorId: string;
  handle: string;
  displayName: string;
  avatarPath: string | null;
  body: string;
  visibility: PostVisibility;
  priceCents: number | null;
  publishedAt: string | null;
  mediaCount: number;
  videoCount: number;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  unlocked: boolean;
  /** Criador com verificação de identidade aprovada (selo). */
  creatorVerified: boolean;
  /** Preenchido só quando o leitor tem acesso; post bloqueado nunca carrega URL. */
  media: PostMedia[];
}

type FeedRow = {
  id: string | null;
  creator_id: string | null;
  handle: string | null;
  display_name: string | null;
  avatar_path: string | null;
  body: string | null;
  visibility: PostVisibility | null;
  price_cents: number | null;
  published_at: string | null;
  media_count: number | null;
  like_count: number | null;
  comment_count: number | null;
  liked_by_me: boolean | null;
  unlocked: boolean | null;
  video_count: number | null;
  creator_verified: boolean | null;
};

const FEED_COLUMNS =
  "id, creator_id, handle, display_name, avatar_path, body, visibility, price_cents, published_at, media_count, like_count, comment_count, liked_by_me, unlocked, video_count, creator_verified";

const toPost = (r: FeedRow): FeedPost => ({
  id: r.id ?? "",
  creatorId: r.creator_id ?? "",
  handle: r.handle ?? "",
  displayName: r.display_name ?? "",
  avatarPath: r.avatar_path,
  body: r.body ?? "",
  visibility: r.visibility ?? "free",
  priceCents: r.price_cents,
  publishedAt: r.published_at,
  mediaCount: r.media_count ?? 0,
  videoCount: r.video_count ?? 0,
  likeCount: r.like_count ?? 0,
  commentCount: r.comment_count ?? 0,
  likedByMe: Boolean(r.liked_by_me),
  unlocked: Boolean(r.unlocked),
  creatorVerified: Boolean(r.creator_verified),
  media: [],
});

/**
 * Busca os caminhos pela RPC post_media_for (que aplica a regra de acesso no banco, com a sessão
 * do leitor) e só então assina URLs curtas com a service_role.
 */
export async function attachMedia(posts: FeedPost[]): Promise<FeedPost[]> {
  const targets = posts.filter((p) => p.unlocked && p.mediaCount > 0);
  if (targets.length === 0) return posts;
  const supabase = await createServerSupabase();
  const rows = await Promise.all(
    targets.map(async (p) => {
      const { data } = await supabase.rpc("post_media_for", { p_post_id: p.id });
      return { postId: p.id, items: data ?? [] };
    }),
  );
  const paths = rows.flatMap((r) =>
    r.items.flatMap((i) => (i.poster_path ? [i.storage_path, i.poster_path] : [i.storage_path])),
  );
  if (paths.length === 0) return posts;

  const urlByPath = await authorizedMediaUrls(supabase, paths, SIGNED_URL_TTL);

  const mediaByPost = new Map(
    rows.map((r) => [
      r.postId,
      r.items
        .map((i) => ({
          kind: (i.kind === "video" ? "video" : "image") as PostMedia["kind"],
          url: urlByPath.get(i.storage_path) ?? "",
          posterUrl: i.poster_path ? (urlByPath.get(i.poster_path) ?? null) : null,
          width: i.width,
          height: i.height,
          duration: i.duration_seconds,
        }))
        .filter((m) => m.url),
    ]),
  );
  return posts.map((p) => ({ ...p, media: mediaByPost.get(p.id) ?? [] }));
}

export async function getFeedCandidates(
  tab: "seguindo" | "para-voce",
  following: string[],
  position?: Position,
) {
  if (tab === "seguindo" && !following.length) return [];
  const supabase = await createServerSupabase();
  let query = supabase
    .from("feed_posts")
    .select(FEED_COLUMNS)
    .not("published_at", "is", null)
    .order("published_at", { ascending: false })
    .order("id")
    .limit(PAGE_SIZE + 1);
  if (position) query = query.or(after(position));
  if (tab === "seguindo") query = query.in("creator_id", following);
  if (!PAID_FEATURES_ENABLED) query = query.eq("visibility", "free");
  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as FeedRow[]).map(toPost);
}

/** Publicações recentes de todos os criadores com mídia (home). Bloqueadas continuam sem URL. */

export async function getRecentPosts(
  kind: "" | "fotos" | "videos" | "ao-vivo",
  position?: Position,
): Promise<{ posts: FeedPost[]; next?: Position }> {
  if (kind === "ao-vivo") return { posts: [] };
  const supabase = await createServerSupabase();
  let query = supabase
    .from("feed_posts")
    .select(FEED_COLUMNS)
    .gt("media_count", 0)
    .not("published_at", "is", null)
    .order("published_at", { ascending: false })
    .order("id")
    .limit(PAGE_SIZE + 1);
  if (position) query = query.or(after(position));
  if (kind === "videos") query = query.gt("video_count", 0);
  if (!PAID_FEATURES_ENABLED) query = query.eq("visibility", "free");
  const { data, error } = await query;
  if (error) throw error;
  // O cursor acompanha os registros lidos, mesmo quando o filtro remove vídeos sem fotos.
  const rows = ((data ?? []) as FeedRow[]).slice(0, PAGE_SIZE).map(toPost);
  const last = rows.at(-1);
  const next =
    (data?.length ?? 0) > PAGE_SIZE && last?.publishedAt
      ? { at: last.publishedAt, id: last.id }
      : undefined;
  const posts = await attachMedia(
    kind === "fotos" ? rows.filter((p) => p.mediaCount > p.videoCount) : rows,
  );
  return { posts, next };
}

export async function getCreatorPosts(creatorId: string, mediaOnly: boolean, position?: Position) {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("feed_posts")
    .select(FEED_COLUMNS)
    .eq("creator_id", creatorId)
    .not("published_at", "is", null)
    .order("published_at", { ascending: false })
    .order("id")
    .limit(PAGE_SIZE + 1);
  if (mediaOnly) query = query.gt("media_count", 0);
  if (position) query = query.or(after(position));
  if (!PAID_FEATURES_ENABLED) query = query.eq("visibility", "free");
  const { data, error } = await query;
  if (error) throw error;
  const rows = ((data ?? []) as FeedRow[]).slice(0, PAGE_SIZE);
  const posts = await attachMedia(rows.map(toPost));
  const last = posts.at(-1);
  const next =
    (data?.length ?? 0) > PAGE_SIZE && last?.publishedAt
      ? { at: last.publishedAt, id: last.id }
      : undefined;
  return { posts, next };
}

export async function getPost(id: string): Promise<FeedPost | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("feed_posts")
    .select(FEED_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (!data || (!PAID_FEATURES_ENABLED && data.visibility !== "free")) return null;
  const [post] = await attachMedia([toPost(data as FeedRow)]);
  return post ?? null;
}

export interface PostComment {
  id: string;
  body: string;
  createdAt: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
}

/** Comentários exigem login (RLS de post_comments é só para autenticados). */
export async function getComments(postId: string, position?: Position): Promise<PostComment[]> {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("post_comments")
    .select("id, body, created_at, author_id")
    .eq("post_id", postId)
    .eq("status", "visible")
    .order("created_at", { ascending: true })
    .order("id")
    .limit(PAGE_SIZE + 1);
  if (position) query = query.or(afterCreation(position, true));
  const { data, error } = await query;
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const { data: authors } = await supabase
    .from("public_profiles")
    .select("id, handle, display_name")
    .in("id", [...new Set(rows.map((r) => r.author_id))]);
  const byId = new Map((authors ?? []).map((a) => [a.id, a]));
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt: r.created_at,
    authorId: r.author_id,
    authorHandle: byId.get(r.author_id)?.handle ?? "",
    authorName: byId.get(r.author_id)?.display_name || byId.get(r.author_id)?.handle || "Usuário",
  }));
}

export async function isFollowing(userId: string | undefined, creatorId: string) {
  if (!userId) return false;
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("follows")
    .select("creator_id")
    .eq("follower_id", userId)
    .eq("creator_id", creatorId)
    .maybeSingle();
  return Boolean(data);
}

export async function getFollowedIds(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("follows").select("creator_id").eq("follower_id", userId);
  return new Set((data ?? []).map((f) => f.creator_id));
}
