import "server-only";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";
import { POST_MEDIA_BUCKET } from "@/features/content/constants";

export interface EditorItem {
  kind: "image" | "video";
  path: string;
  poster: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  size: number | null;
  /** Pré-visualização para o dono (URL assinada curta). */
  previewUrl: string | null;
}

export interface PackageForEdit {
  id: string;
  status: string;
  hasPublished: boolean;
  version: number;
  title: string;
  description: string;
  category: string | null;
  priceCents: number;
  audience: "all" | "subscribers";
  coverPath: string | null;
  items: EditorItem[];
}

/**
 * Carrega o pacote do próprio criador para edição: o rascunho aberto ou, se não houver,
 * a versão publicada (salvar cria uma nova versão a partir dela).
 */
export async function getPackageForEdit(
  id: string,
  userId: string,
): Promise<PackageForEdit | null> {
  const supabase = await createServerSupabase();
  const { data: pkg } = await supabase
    .from("packages")
    .select("id, status, creator_id, current_version_id")
    .eq("id", id)
    .maybeSingle();
  if (!pkg || pkg.creator_id !== userId) return null;

  const { data: versions } = await supabase
    .from("package_versions")
    .select("id, version, status, title, description, category, price_cents, audience, cover_path")
    .eq("package_id", id)
    .in("status", ["draft", "published"]);
  const v =
    (versions ?? []).find((x) => x.status === "draft") ??
    (versions ?? []).find((x) => x.status === "published");
  if (!v) return null;

  const { data: items } = await supabase
    .from("package_items")
    .select(
      "kind, storage_path, poster_path, width, height, duration_seconds, size_bytes, position",
    )
    .eq("version_id", v.id)
    .order("position");

  const previewPaths = (items ?? []).map((i) => i.poster_path ?? i.storage_path);
  const { data: signed } = previewPaths.length
    ? await createServiceSupabase()
        .storage.from(POST_MEDIA_BUCKET)
        .createSignedUrls(previewPaths, 900)
    : { data: [] as Array<{ path: string | null; signedUrl: string }> };
  const urlBy = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  return {
    id: pkg.id,
    status: pkg.status,
    hasPublished: Boolean(pkg.current_version_id),
    version: v.version,
    title: v.title,
    description: v.description,
    category: v.category,
    priceCents: v.price_cents,
    audience: v.audience,
    coverPath: v.cover_path,
    items: (items ?? []).map((i) => ({
      kind: i.kind === "video" ? "video" : "image",
      path: i.storage_path,
      poster: i.poster_path,
      width: i.width,
      height: i.height,
      duration: i.duration_seconds,
      size: i.size_bytes,
      previewUrl: urlBy.get(i.poster_path ?? i.storage_path) ?? null,
    })),
  };
}

export interface PublicPackage {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  audience: "all" | "subscribers";
  coverPath: string | null;
  photoCount: number;
  videoCount: number;
  version: number;
  versionId: string;
}

export async function getCreatorPackages(creatorId: string): Promise<PublicPackage[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("public_packages")
    .select(
      "id, title, description, price_cents, audience, cover_path, photo_count, video_count, version, version_id",
    )
    .eq("creator_id", creatorId)
    .order("published_at", { ascending: false })
    .limit(50);
  return (data ?? []).map((p) => ({
    id: p.id ?? "",
    title: p.title ?? "",
    description: p.description ?? "",
    priceCents: p.price_cents ?? 0,
    audience: p.audience ?? "all",
    coverPath: p.cover_path,
    photoCount: p.photo_count ?? 0,
    videoCount: p.video_count ?? 0,
    version: p.version ?? 1,
    versionId: p.version_id ?? "",
  }));
}

export interface MarketPackage extends PublicPackage {
  creatorId: string;
  creatorHandle: string;
  creatorName: string;
  creatorVerified: boolean;
  category: string | null;
  publishedAt: string | null;
}

export type PackageFilter = "todos" | "fotos-videos" | "so-fotos" | "ate-50" | "lancamentos";
export type PackageSort = "recentes" | "menor-preco";

const toMarket = (
  p: {
    id: string;
    title: string;
    description: string;
    price_cents: number;
    audience: "all" | "subscribers";
    cover_path: string | null;
    photo_count: number | null;
    video_count: number | null;
    version: number;
    version_id: string;
    creator_id: string;
    handle: string;
    display_name: string;
    category: string | null;
    published_at: string | null;
  },
  verified: Set<string>,
): MarketPackage => ({
  id: p.id,
  title: p.title,
  description: p.description,
  priceCents: p.price_cents,
  audience: p.audience,
  coverPath: p.cover_path,
  photoCount: p.photo_count ?? 0,
  videoCount: p.video_count ?? 0,
  version: p.version,
  versionId: p.version_id,
  creatorId: p.creator_id,
  creatorHandle: p.handle,
  creatorName: p.display_name || p.handle,
  creatorVerified: verified.has(p.creator_id),
  category: p.category,
  publishedAt: p.published_at,
});

const MARKET_COLUMNS =
  "id, title, description, price_cents, audience, cover_path, photo_count, video_count, version, version_id, creator_id, handle, display_name, category, published_at";

async function verifiedCreators(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("public_profiles")
    .select("id, is_verified")
    .in("id", [...new Set(ids)]);
  return new Set((data ?? []).filter((r) => r.is_verified && r.id).map((r) => r.id as string));
}

/** Vitrine pública de pacotes (todos os criadores), com os filtros e a ordenação do canvas. */
export async function listMarketPackages(opts: {
  filter?: PackageFilter;
  sort?: PackageSort;
  limit?: number;
}): Promise<MarketPackage[]> {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("public_packages")
    .select(MARKET_COLUMNS)
    .limit(opts.limit ?? 48);
  if (opts.filter === "ate-50") query = query.lte("price_cents", 5000);
  if (opts.filter === "lancamentos") {
    const since = new Date(Date.now() - 14 * 86400_000).toISOString();
    query = query.gte("published_at", since);
  }
  query =
    opts.sort === "menor-preco"
      ? query.order("price_cents", { ascending: true })
      : query.order("published_at", { ascending: false });
  const { data } = await query;
  let rows = data ?? [];
  if (opts.filter === "so-fotos") rows = rows.filter((p) => (p.video_count ?? 0) === 0);
  if (opts.filter === "fotos-videos")
    rows = rows.filter((p) => (p.video_count ?? 0) > 0 && (p.photo_count ?? 0) > 0);
  const verified = await verifiedCreators(rows.map((r) => r.creator_id));
  return rows.map((r) => toMarket(r, verified));
}

/** Pacote publicado (versão atual) para a página de detalhe pública. */
export async function getMarketPackage(id: string): Promise<MarketPackage | null> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("public_packages")
    .select(MARKET_COLUMNS + ", version_published_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as Parameters<typeof toMarket>[0] & {
    version_published_at: string | null;
  };
  const verified = await verifiedCreators([row.creator_id]);
  return { ...toMarket(row, verified), publishedAt: row.version_published_at ?? row.published_at };
}
