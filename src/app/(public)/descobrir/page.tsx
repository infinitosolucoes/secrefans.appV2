import { automaticBatch } from "@/lib/pagination";
import { LoadMore } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import Link from "next/link";
import { ArrowRight, Flame, Lock, ShieldCheck, Infinity as InfinityIcon } from "lucide-react";
import { Placement } from "@/features/ads/Placement";
import { AppShell } from "@/components/layout/AppShell";
import {
  BrandArt,
  CategoryTile,
  CreatorCard,
  EmptyState,
  PremiumBanner,
  ScrollRow,
  SectionHeader,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { getSessionUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { CATEGORIES, categoryHref } from "@/features/discovery/categories";
import { BANNER_BUCKET, publicImageUrl } from "@/features/content/constants";
import { RecentPostTile } from "@/features/content/RecentPostTile";
import { AppVersionLink } from "@/features/releases/AppVersionLink";
import { getRecentPosts } from "@/features/content/queries";

const POST_TABS = [
  { tipo: "", label: "Todos" },
  { tipo: "fotos", label: "Fotos" },
  { tipo: "videos", label: "Vídeos" },
  { tipo: "ao-vivo", label: "Ao vivo" },
] as const;

const SEALS = [
  { icon: Lock, label: "Conteúdo exclusivo" },
  { icon: InfinityIcon, label: "Conexões reais" },
  { icon: ShieldCheck, label: "Privacidade e segurança" },
  { icon: Flame, label: "Mais liberdade" },
];

export const metadata: Metadata = { title: "Descobrir" };

/** Home de descoberta (canvas "Home", com sidebar). Visitantes chegam aqui pela landing. */
export default async function Descobrir({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const { tipo = "" } = await searchParams;
  const tab = POST_TABS.find((t) => t.tipo === tipo) ?? POST_TABS[0];
  const tabHref = (t: string) =>
    t ? `/descobrir?tipo=${t}#publicacoes` : "/descobrir#publicacoes";
  const supabase = await createServerSupabase();
  const [user, { data: creators }, recent] = await Promise.all([
    getSessionUser(),
    supabase
      .from("public_profiles")
      .select("handle, display_name, is_creator, is_verified, banner_path")
      .eq("is_creator", true)
      .order("created_at", { ascending: false })
      .limit(12),
    getRecentPosts(tab.tipo),
  ]);
  const featured = creators ?? [];

  return (
    <AppShell user={user} active="/descobrir">
      <Placement slot="master" />
      {/* Hero */}
      <section className="relative -mx-4 -mt-6 overflow-hidden border-b border-border/50 md:-mx-8">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-3/5 md:block"
          aria-hidden
        >
          <BrandArt className="h-full w-full opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/80 to-surface/20" />
        </div>
        <div className="relative flex flex-col gap-6 px-4 py-12 md:px-10 md:py-16 lg:pr-[420px]">
          <p className="type-tagline text-ink">Conteúdo • Conexão • Liberdade</p>
          <h1 className="type-hero-italic-fluid text-ink">
            Mais que <span className="gradient-text">conteúdo.</span>
            <br />É você no controle.
          </h1>
          <p className="max-w-[460px] text-lg leading-7 text-ink">
            Um espaço para descobrir criadores e acompanhar suas publicações.
          </p>
          <div>
            <Link
              href={user ? "/inicio" : "/criar-conta"}
              className="inline-flex h-14 items-center gap-3 rounded-pill gradient-cta px-9 text-lg font-extrabold text-on-accent shadow-glow-lg hover:brightness-110"
            >
              {user ? "Ir para o feed" : "Criar conta grátis"}
              <ArrowRight className="size-5" aria-hidden />
            </Link>
          </div>
          <ul className="mt-2 flex flex-wrap items-center gap-y-3" aria-label="Pilares">
            {SEALS.map(({ icon: Icon, label }, i) => (
              <li
                key={label}
                className={cn(
                  "flex items-center gap-3 pr-5 type-caption leading-4 text-ink-muted",
                  i > 0 && "border-l border-border pl-5",
                )}
              >
                <Icon aria-hidden className="size-6 shrink-0 text-accent" strokeWidth={1.6} />
                <span className="max-w-[120px]">{label}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="pointer-events-none absolute top-8 right-10 hidden max-w-xs -rotate-6 text-right type-script-fluid text-accent-text [text-shadow:0_0_14px_color-mix(in_srgb,var(--rosa-neon)_50%,transparent)] lg:block">
          Liberdade tem mais sentido aqui.
        </p>
        {featured.length > 0 && (
          <div className="absolute right-10 bottom-8 hidden w-[310px] rounded-lg border border-border bg-surface/80 p-5 backdrop-blur lg:block">
            <p className="type-feature-title text-ink">Criadores reais</p>
            <p className="type-label font-normal text-ink-muted">Conteúdos autênticos</p>
            <div className="mt-3 flex items-center -space-x-2" aria-hidden>
              {featured.slice(0, 4).map((c, i) => (
                <span
                  key={c.handle}
                  className={cn(
                    "grid size-11 place-items-center rounded-full border-2 border-surface type-label font-bold text-on-accent",
                    i % 2
                      ? "bg-gradient-to-br from-cinza-roxeado to-rosa-claro"
                      : "bg-gradient-to-br from-rosa-claro to-rosa-profundo",
                  )}
                >
                  {(c.display_name || c.handle || "?").charAt(0).toUpperCase()}
                </span>
              ))}
              <span className="grid size-11 place-items-center rounded-full border-2 border-surface bg-rosa-neon type-label font-bold text-on-accent">
                +18
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Explore por categoria */}
      <section className="mt-10" aria-labelledby="categorias">
        <SectionHeader title="Explore por categoria" href="/explorar" />
        <h2 id="categorias" className="sr-only">
          Categorias
        </h2>
        <div className="flex flex-wrap gap-3">
          {CATEGORIES.map((c) => (
            <CategoryTile
              key={c.slug}
              href={categoryHref(c.slug)}
              icon={c.icon}
              label={c.label}
              active={c.slug === "todos"}
            />
          ))}
        </div>
      </section>

      {/* Criadores em destaque */}
      <section className="mt-12">
        <SectionHeader title="Criadores em destaque" href="/criadores" linkLabel="Ver todos" />
        {featured.length === 0 ? (
          <EmptyState
            title="Os primeiros criadores estão chegando"
            description="Criadores aparecem aqui depois da verificação de identidade."
          />
        ) : (
          <ScrollRow label="Criadores em destaque">
            {featured.map((c) => (
              <div key={c.handle} className="snap-start">
                <CreatorCard
                  handle={c.handle ?? ""}
                  name={c.display_name ?? ""}
                  verified={Boolean(c.is_verified)}
                  coverUrl={publicImageUrl(BANNER_BUCKET, c.banner_path)}
                />
              </div>
            ))}
          </ScrollRow>
        )}
      </section>

      {PAID_FEATURES_ENABLED && (
        <div className="mt-12">
          <PremiumBanner
            title="Conteúdo premium"
            text="Assine seus criadores favoritos e tenha acesso a fotos, vídeos e conversas exclusivas."
            href={user ? "/explorar" : "/criar-conta"}
            cta="Quero ver mais"
          />
        </div>
      )}

      {/* Publicações recentes */}
      <section className="mt-12 scroll-mt-24" id="publicacoes">
        <div className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-3">
          <h2 className="type-heading text-ink">Publicações recentes</h2>
          <nav aria-label="Tipo de publicação" className="flex flex-wrap gap-2">
            {POST_TABS.map((t) => {
              const on = t.tipo === tab.tipo;
              return (
                <Link
                  key={t.tipo || "todos"}
                  href={tabHref(t.tipo)}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 items-center rounded-pill border px-5 type-label",
                    on
                      ? "border-accent bg-surface-alt text-accent-text"
                      : "border-transparent text-ink-muted hover:text-ink",
                  )}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
        </div>
        {!recent.posts.length && !recent.next ? (
          <EmptyState
            title="Nenhuma publicação ainda"
            description="As publicações dos criadores aparecem aqui assim que forem publicadas."
          />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-4">
            <RecentBatch
              key={tab.tipo}
              kind={tab.tipo}
              viewerId={user?.id}
              page={recent}
              batch={1}
            />
          </ul>
        )}
      </section>

      <footer className="mt-14 flex flex-wrap gap-4 border-t border-border pt-6 type-caption text-ink-muted">
        <span>© {new Date().getFullYear()} Secretfans · Somente maiores de 18 anos</span>
        <Link href="/termos" className="hover:text-ink">
          Termos
        </Link>
        <Link href="/privacidade" className="hover:text-ink">
          Privacidade
        </Link>
        <span>#sejasecret</span>
        <AppVersionLink />
      </footer>
    </AppShell>
  );
}

function RecentBatch({
  kind,
  page,
  viewerId,
  batch,
}: {
  kind: Parameters<typeof getRecentPosts>[0];
  page: Awaited<ReturnType<typeof getRecentPosts>>;
  viewerId?: string;
  batch: number;
}) {
  const { posts, next } = page;
  async function load() {
    "use server";
    const user = await getSessionUser();
    if (user?.id !== viewerId || !next) throw new Error("Sessão alterada");
    const more = await getRecentPosts(kind, next);
    return <RecentBatch page={more} viewerId={viewerId} kind={kind} batch={batch + 1} />;
  }
  return (
    <>
      {posts.map((p) => (
        <RecentPostTile key={p.id} post={p} />
      ))}
      {next ? (
        <LoadMore layout="list" automatic={automaticBatch(batch)} load={load} />
      ) : (
        !posts.length && (
          <li role="status" className="col-span-full text-center text-ink-muted">
            Nenhuma outra publicação.
          </li>
        )
      )}
    </>
  );
}
