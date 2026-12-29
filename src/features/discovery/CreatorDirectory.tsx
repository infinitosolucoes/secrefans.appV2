import { automaticBatch, afterCreation, PAGE_SIZE, type Position } from "@/lib/pagination";
import { LoadMore } from "@/components/ui/LoadMore";
import { Alert, EmptyState } from "@/components/ui";
import { getSessionUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { getFollowedIds } from "@/features/content/queries";
import { CreatorGrid } from "./CreatorGrid";

type Options = {
  term?: string;
  category?: string;
  creatorType?: string;
  viewerId?: string;
  emptyTitle: string;
  emptyDescription: string;
};
async function getCreators({ term, category, creatorType }: Options, position?: Position) {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("public_profiles")
    .select(
      "id, handle, display_name, is_creator, is_verified, avatar_path, banner_path, categories, creator_type, subscription_price_cents, created_at",
    )
    .eq("is_creator", true)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(PAGE_SIZE + 1);
  if (term) query = query.or(`handle.ilike.%${term}%,display_name.ilike.%${term}%`);
  if (category && category !== "todos") query = query.contains("categories", [category]);
  if (creatorType) query = query.eq("creator_type", creatorType);
  if (position) query = query.or(afterCreation(position));
  return query;
}

export async function CreatorDirectory(options: Options) {
  const [{ data, error }, followed] = await Promise.all([
    getCreators(options),
    getFollowedIds(options.viewerId),
  ]);
  if (error) return <Alert tone="error">Não foi possível carregar os criadores.</Alert>;
  if (!data?.length)
    return <EmptyState title={options.emptyTitle} description={options.emptyDescription} />;
  return (
    <ul className="catalog-grid" key={JSON.stringify(options)}>
      <CreatorBatch options={options} rows={data} followed={followed} batch={1} />
    </ul>
  );
}

function CreatorBatch({
  options,
  rows,
  followed,
  batch,
}: {
  options: Options;
  rows: NonNullable<Awaited<ReturnType<typeof getCreators>>["data"]>;
  followed: Set<string>;
  batch: number;
}) {
  const creators = rows.slice(0, PAGE_SIZE);
  const last = creators.at(-1);
  const position = last?.id && last.created_at ? { id: last.id, at: last.created_at } : undefined;
  async function load() {
    "use server";
    const user = await getSessionUser();
    if (user?.id !== options.viewerId || !position) throw new Error("Sessão alterada");
    const [{ data, error }, nextFollowed] = await Promise.all([
      getCreators(options, position),
      getFollowedIds(user?.id),
    ]);
    if (error) throw error;
    if (!data?.length)
      return (
        <li className="col-span-full" role="status">
          Fim da lista.
        </li>
      );
    return <CreatorBatch options={options} rows={data} followed={nextFollowed} batch={batch + 1} />;
  }
  return (
    <>
      <CreatorGrid
        creators={creators}
        viewerId={options.viewerId}
        followed={followed}
      />
      {rows.length > PAGE_SIZE && position && (
        <LoadMore layout="list" automatic={automaticBatch(batch)} load={load} />
      )}
    </>
  );
}
