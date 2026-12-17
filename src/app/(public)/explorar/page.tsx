import type { Metadata } from "next";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import Link from "next/link";
import { Placement } from "@/features/ads/Placement";
import { AppShell } from "@/components/layout/AppShell";
import { Package, SlidersHorizontal } from "lucide-react";
import { Alert, PremiumBanner, SearchPill } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CreatorGrid } from "@/features/discovery/CreatorGrid";
import {
  CATEGORIES,
  CREATOR_TYPES,
  creatorTypeLabel,
  explorarHref,
} from "@/features/discovery/categories";
import { getFollowedIds } from "@/features/content/queries";
import { getSessionUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";

export const metadata: Metadata = { title: "Explorar" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; tipo?: string }>;
}) {
  const { q = "", categoria = "todos", tipo = "" } = await searchParams;
  const term = q
    .trim()
    .slice(0, 60)
    .replace(/[%_,()]/g, "");
  const activeCategory = CATEGORIES.some((c) => c.slug === categoria) ? categoria : "todos";
  const activeType = CREATOR_TYPES.some((t) => t.slug === tipo) ? tipo : "";
  const supabase = await createServerSupabase();

  let query = supabase
    .from("public_profiles")
    .select(
      "id, handle, display_name, is_creator, is_verified, avatar_path, banner_path, categories, creator_type, subscription_price_cents",
    )
    .eq("is_creator", true)
    .order("created_at", { ascending: false })
    .limit(48);
  if (term) query = query.or(`handle.ilike.%${term}%,display_name.ilike.%${term}%`);
  if (activeCategory !== "todos") query = query.contains("categories", [activeCategory]);
  if (activeType) query = query.eq("creator_type", activeType);

  const [user, { data, error }] = await Promise.all([getSessionUser(), query]);
  const followed = await getFollowedIds(user?.id);
  const categoryLabel =
    activeCategory !== "todos" ? CATEGORIES.find((c) => c.slug === activeCategory)?.label : null;
  const typeLabel = creatorTypeLabel(activeType);
  const filterLabel = [typeLabel, categoryLabel].filter(Boolean).join(" · ");

  const pill = (on: boolean) =>
    cn(
      "inline-flex h-11 shrink-0 items-center rounded-pill border px-5 type-label transition",
      on
        ? "border-accent bg-surface-alt text-accent-text shadow-glow-sm"
        : "border-border text-ink hover:border-accent",
    );
  const typeLink = (slug: string, label: string) => (
    <Link
      key={slug || "todos"}
      href={explorarHref({
        categoria: activeCategory,
        tipo: slug || undefined,
        q: term || undefined,
      })}
      aria-current={activeType === slug ? "page" : undefined}
      className={cn(
        "flex items-center rounded-md px-3 py-2 type-label hover:bg-surface",
        activeType === slug ? "text-accent-text" : "text-ink",
      )}
    >
      {label}
    </Link>
  );

  return (
    <AppShell user={user} active="/explorar">
      {process.env.NEXT_PUBLIC_SHOPPING_ENABLED==="true"&& <Link href="/lojas" className="mb-5 block font-bold text-accent-text md:hidden">Lojas e cupons →</Link>}
      <Placement slot="explore"/>
      <header className="mb-6">
        <h1 className="text-[34px] leading-10 font-extrabold text-ink">Explorar</h1>
        <p className="mt-1 type-body text-ink-muted">
          Descubra criadores verificados por categoria.
        </p>
      </header>
      <SearchPill className="mb-6 max-w-none md:hidden" defaultValue={q} />
      <div className="mb-8 flex items-start justify-between gap-4">
        <nav aria-label="Categorias" className="flex flex-wrap gap-3">
          {CATEGORIES.filter((c) => c.slug !== "ao-vivo").map((c) => (
            <Link
              key={c.slug}
              href={explorarHref({
                categoria: c.slug,
                tipo: activeType || undefined,
                q: term || undefined,
              })}
              aria-current={c.slug === activeCategory ? "page" : undefined}
              className={pill(c.slug === activeCategory)}
            >
              {c.label}
            </Link>
          ))}
        </nav>
        <details className="group relative shrink-0">
          <summary
            className={cn(
              pill(Boolean(activeType)),
              "cursor-pointer list-none gap-2 marker:hidden [&::-webkit-details-marker]:hidden",
            )}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            Filtros
          </summary>
          <div className="absolute right-0 z-20 mt-2 w-56 rounded-lg border border-border bg-surface-alt p-2 shadow-glow-sm">
            <p className="px-3 py-1.5 type-caption font-semibold tracking-widest text-ink-muted uppercase">
              Tipo de perfil
            </p>
            {typeLink("", "Todos os perfis")}
            {CREATOR_TYPES.map((t) => typeLink(t.slug, t.label))}
          </div>
        </details>
      </div>
      <h2 className="mb-5 type-feature-title text-ink">
        {term ? `Resultados para "${term}"` : filterLabel || "Criadores em alta"}
      </h2>
      {error ? (
        <Alert tone="error">Não foi possível carregar os criadores.</Alert>
      ) : (
        <CreatorGrid
          creators={data ?? []}
          followed={followed}
          viewerId={user?.id}
          emptyTitle={
            term
              ? `Nenhum criador encontrado para "${term}"`
              : filterLabel
                ? `Nenhum criador em ${filterLabel} ainda`
                : "Nenhum criador verificado ainda"
          }
          emptyDescription="Criadores aparecem aqui depois da verificação de identidade."
        />
      )}
      {PAID_FEATURES_ENABLED && (
        <div className="mt-8">
          <PremiumBanner
            icon={Package}
            title="Pacotes de fotos e vídeos"
            text="Compre pacotes avulsos com preço definido por cada criador, sem precisar assinar."
            href="/pacotes"
            cta="Ver pacotes"
          />
        </div>
      )}
    </AppShell>
  );
}
