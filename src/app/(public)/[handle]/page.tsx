import { automaticBatch } from "@/lib/pagination";
import { ProgressiveItems } from "@/components/ui/LoadMore";
import { LoadMore } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, ExternalLink, Gift, MessageCircle, Pencil } from "lucide-react";
import { startConversationAction } from "@/features/messages/actions";
import { checkoutHref } from "@/features/commerce/constants";
import {
  getOwnedPackageVersions,
  getSubscriptionOptions,
  getViewerSubscription,
} from "@/features/commerce/queries";
import { SubscriptionOffer } from "@/features/commerce/SubscriptionOffer";
import { TipButton } from "@/features/commerce/TipModal";
import { AppShell } from "@/components/layout/AppShell";
import { Avatar } from "@/components/domain/Avatar";
import { buttonClasses, EmptyState, LinkTabs, MediaPlaceholder } from "@/components/ui";
import { UrlField } from "@/components/ui/UrlField";
import { SITE_ORIGIN } from "@/lib/seo";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import { resolveTheme, THEME_COOKIE } from "@/lib/theme";
import { createServerSupabase } from "@/server/auth/supabase";
import { getSessionUser } from "@/server/auth/session";
import { CATEGORIES, creatorTypeLabel, explorarHref } from "@/features/discovery/categories";
import { BANNER_BUCKET, publicImageUrl } from "@/features/content/constants";
import { MediaGrid } from "@/features/content/MediaGrid";
import { ProfilePostTile } from "@/features/content/ProfilePostTile";
import { ExpandableBio } from "@/features/identity/ExpandableBio";
import { FollowButton, ReportButton } from "@/features/content/interactions";
import { PackageCard } from "@/features/packages/PackageCard";
import { SocialLinks } from "@/features/identity/SocialLinks";
import { parseSocials } from "@/features/identity/socials";
import { getCreatorPackages } from "@/features/packages/queries";
import { getCreatorPosts, isFollowing } from "@/features/content/queries";

const HANDLE = /^[a-z0-9_.]{3,30}$/;

const compact = (n: number) =>
  new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(n);

async function loadProfile(handle: string) {
  if (!HANDLE.test(handle)) return null;
  const supabase = await createServerSupabase();
  // Somente a view pública: nunca colunas privadas de profiles.
  const { data } = await supabase
    .from("public_profiles")
    .select(
      "id, handle, display_name, bio, is_creator, is_verified, avatar_path, banner_path, categories, links, socials, creator_type, subscription_price_cents",
    )
    .eq("handle", handle)
    .maybeSingle();
  return data;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const profile = await loadProfile(decodeURIComponent(handle).toLowerCase());
  return {
    title: profile
      ? `${profile.display_name || profile.handle} (@${profile.handle})`
      : "Perfil não encontrado",
  };
}

export default async function PublicProfile({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const [{ handle }, { aba }] = await Promise.all([params, searchParams]);
  const [profile, user, cookieStore] = await Promise.all([
    loadProfile(decodeURIComponent(handle).toLowerCase()),
    getSessionUser(),
    cookies(),
  ]);
  if (!profile || !profile.id || !profile.handle) notFound();

  const supabase = await createServerSupabase();
  const isOwner = user?.id === profile.id;
  const tab =
    aba === "sobre" || (PAID_FEATURES_ENABLED && aba === "pacotes") || aba === "midias"
      ? (aba as "sobre" | "pacotes" | "midias")
      : "publicacoes";
  const [
    { posts, next },
    packages,
    following,
    { data: stats },
    owned,
    subscription,
    subscriptionOptions,
  ] = await Promise.all([
    profile.is_creator && (tab === "publicacoes" || tab === "midias")
      ? getCreatorPosts(profile.id, tab === "midias")
      : Promise.resolve({ posts: [], next: undefined }),
    PAID_FEATURES_ENABLED && profile.is_creator
      ? getCreatorPackages(profile.id)
      : Promise.resolve([]),
    isFollowing(user?.id, profile.id),
    supabase.rpc("creator_stats", { p_creator_id: profile.id }).single(),
    PAID_FEATURES_ENABLED && profile.is_creator
      ? getOwnedPackageVersions(user?.id)
      : Promise.resolve(new Set<string>()),
    PAID_FEATURES_ENABLED && profile.is_creator
      ? getViewerSubscription(user?.id, profile.id)
      : Promise.resolve(null),
    PAID_FEATURES_ENABLED &&
    profile.is_creator &&
    profile.subscription_price_cents != null &&
    user?.id !== profile.id
      ? getSubscriptionOptions(profile.id)
      : Promise.resolve([]),
  ]);

  const name = profile.display_name || profile.handle;
  const bannerUrl = publicImageUrl(BANNER_BUCKET, profile.banner_path);
  const profileUrl = `${SITE_ORIGIN}/${profile.handle}`;
  const base = `/${profile.handle}`;
  const categories = (profile.categories ?? [])
    .map((slug) => CATEGORIES.find((c) => c.slug === slug))
    .filter((c): c is (typeof CATEGORIES)[number] => Boolean(c));
  const typeLabel = creatorTypeLabel(profile.creator_type);
  const claro = resolveTheme(cookieStore.get(THEME_COOKIE)?.value) === "claro";
  const hasMobileOffer = claro && subscriptionOptions.length > 0 && !subscription;

  const tabs = [
    { href: base, label: "Publicações" },
    ...(profile.is_creator
      ? [
          {
            href: `${base}?aba=midias`,
            label: `Mídias (${(stats?.photos ?? 0) + (stats?.videos ?? 0)})`,
          },
          ...(PAID_FEATURES_ENABLED ? [{ href: `${base}?aba=pacotes`, label: "Pacotes" }] : []),
        ]
      : []),
    { href: `${base}?aba=sobre`, label: "Sobre" },
  ];
  const outlineBtn =
    "inline-flex h-12 items-center justify-center gap-2 rounded-pill border border-border bg-surface px-6 type-label font-bold text-ink hover:border-accent claro:max-sm:px-2.5 claro:max-sm:text-xs";

  const packagesBlock = (
    <section
      aria-labelledby="pacotes-venda"
      className="claro:rounded-lg claro:border claro:border-border claro:bg-surface claro:p-4 claro:shadow-card"
    >
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id="pacotes-venda" className="type-feature-title text-ink">
          Pacotes à venda
        </h2>
        {tab !== "pacotes" && (
          <Link
            href={`${base}?aba=pacotes`}
            className="type-label text-accent-text hover:underline"
          >
            Ver todos →
          </Link>
        )}
      </div>
      {packages.length === 0 ? (
        <EmptyState
          title="Nenhum pacote à venda"
          description={
            isOwner
              ? "Monte seu primeiro pacote de fotos e vídeos no Studio."
              : "Quando houver pacotes, eles aparecem aqui."
          }
          action={
            isOwner ? (
              <Link href="/estudio/pacotes/novo" className={buttonClasses("outline", "sm")}>
                Novo pacote
              </Link>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 claro:xl:grid-cols-1">
          <ProgressiveItems layout="list" key={tab}>
            {(tab === "pacotes" ? packages : packages.slice(0, 2)).map((p) => (
              <li key={p.id} className="flex">
                <PackageCard pkg={p} owned={owned.has(p.versionId)} isOwner={isOwner} />
              </li>
            ))}
          </ProgressiveItems>
        </ul>
      )}
    </section>
  );

  return (
    <AppShell user={user}>
      <div className="claro:grid claro:gap-6 claro:max-md:-mx-4 claro:max-md:-mt-6 claro:xl:grid-cols-[minmax(0,1fr)_320px] claro:xl:grid-rows-[auto_1fr]">
        {/* Cabeçalho: capa, avatar, nome, contadores e ações */}
        <section className="overflow-hidden rounded-lg border border-border bg-surface-alt/40 claro:rounded-[24px] claro:bg-surface claro:shadow-card claro:max-md:rounded-none claro:max-md:border-x-0">
          <div
            className="relative h-40 border-b border-border md:h-[230px] claro:md:h-60"
            aria-hidden
          >
            {bannerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- banner público do perfil
              <img src={bannerUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <MediaPlaceholder className="h-full w-full" />
            )}
          </div>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4 px-5 pb-6 md:px-8 claro:items-start claro:px-4">
            <Avatar
              path={profile.avatar_path}
              name={name}
              size="xl"
              className="relative z-10 -mt-14 size-[104px] border-4 border-surface text-3xl shadow-glow-sm md:size-[122px] claro:ring-4 claro:ring-rosa-neon claro:md:size-[120px]"
            />
            <div className="min-w-0 flex-1 basis-64 pt-3 claro:order-last claro:basis-full claro:pt-0">
              <h1 className="flex items-center gap-2 text-[32px] leading-9 font-extrabold text-ink claro:text-[26px]">
                <span className="truncate">{name}</span>
                {profile.is_verified && (
                  <BadgeCheck
                    className="size-6 shrink-0 text-accent"
                    aria-label="Criador verificado"
                  />
                )}
              </h1>
              <p className="type-body text-ink-muted">
                @{profile.handle}
                {profile.is_creator && (categories[0] || typeLabel) && (
                  <> · {categories[0]?.label ?? typeLabel}</>
                )}
              </p>
              {claro && profile.bio && (
                <div className="mt-3">
                  <ExpandableBio text={profile.bio} />
                </div>
              )}
              {profile.is_creator && (
                <ul
                  aria-label="Números do perfil"
                  className="mt-3 flex flex-wrap gap-x-5 gap-y-1 type-label font-normal text-ink-muted"
                >
                  {(
                    [
                      [stats?.posts ?? 0, stats?.posts === 1 ? "publicação" : "publicações"],
                      ...(claro
                        ? ([
                            [stats?.photos ?? 0, "fotos"],
                            [stats?.videos ?? 0, "vídeos"],
                          ] as const)
                        : ([
                            [packages.length, packages.length === 1 ? "pacote" : "pacotes"],
                          ] as const)),
                      [stats?.followers ?? 0, "seguidores"],
                    ] as const
                  ).map(([n, label]) => (
                    <li key={label}>
                      <strong className="font-bold text-ink claro:block">{compact(n)}</strong>{" "}
                      {label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-wrap gap-3 claro:grow claro:justify-end claro:pt-2 claro:max-sm:gap-2">
              {isOwner ? (
                <Link href="/conta/perfil" className={outlineBtn}>
                  <Pencil className="size-4" aria-hidden />
                  Editar perfil
                </Link>
              ) : (
                profile.is_creator && (
                  <>
                    {user ? (
                      <form action={startConversationAction}>
                        <input type="hidden" name="otherId" value={profile.id} />
                        <button type="submit" className={outlineBtn}>
                          <MessageCircle className="size-4" aria-hidden />
                          Mensagem
                        </button>
                      </form>
                    ) : (
                      <Link
                        href={`/entrar?next=${encodeURIComponent(`/${profile.handle}`)}`}
                        className={outlineBtn}
                      >
                        <MessageCircle className="size-4" aria-hidden />
                        Mensagem
                      </Link>
                    )}
                    {PAID_FEATURES_ENABLED &&
                      (user ? (
                        <TipButton
                          creator={{
                            id: profile.id,
                            name,
                            handle: profile.handle,
                            avatarPath: profile.avatar_path,
                          }}
                          label="Enviar mimo"
                          className={outlineBtn}
                        />
                      ) : (
                        <Link href={checkoutHref("mimo", profile.id)} className={outlineBtn}>
                          <Gift className="size-4" aria-hidden />
                          Enviar mimo
                        </Link>
                      ))}
                    <FollowButton
                      outline
                      creatorId={profile.id}
                      following={following}
                      loggedIn={Boolean(user)}
                      size="md"
                      className="h-12 claro:max-sm:px-2.5 claro:max-sm:text-xs"
                    />
                  </>
                )
              )}
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 @[52rem]/page:grid-cols-[minmax(0,1fr)_312px] claro:contents">
          <div className="min-w-0">
            <div className="mb-5 claro:max-md:px-4">
              <LinkTabs
                items={tabs}
                active={tab === "publicacoes" ? base : `${base}?aba=${tab}`}
                className="claro:max-md:flex-nowrap claro:max-md:overflow-x-auto claro:max-md:py-1 claro:max-md:[&_a]:shrink-0 claro:max-md:[&_a]:px-3"
              />
            </div>

            {tab === "pacotes" ? (
              packagesBlock
            ) : tab === "sobre" ? (
              <section className="flex max-w-2xl flex-col gap-6">
                {!profile.bio && (
                  <p className="type-body text-ink-muted">Este perfil ainda não tem bio.</p>
                )}
                {(profile.links ?? []).length > 0 && (
                  <ul className="flex flex-col gap-2">
                    {(profile.links ?? []).map((l) => (
                      <li key={l}>
                        <a
                          href={l}
                          target="_blank"
                          rel="noopener noreferrer nofollow ugc"
                          className="inline-flex items-center gap-2 type-label text-accent-text hover:underline"
                        >
                          <ExternalLink className="size-4" aria-hidden />
                          {l.replace(/^https:\/\//, "")}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="max-w-md">
                  <UrlField url={profileUrl} />
                </div>
              </section>
            ) : tab === "midias" ? (
              posts.some((p) => p.mediaCount > 0) ? (
                <ul aria-label="Mídias" className="grid grid-cols-3 gap-1 md:gap-2">
                  <ProfileBatch
                    key={profile.id + tab}
                    creatorId={profile.id}
                    viewerId={user?.id}
                    page={{ posts, next }}
                    batch={1}
                    mediaOnly
                  />
                </ul>
              ) : (
                <EmptyState
                  title="Nenhuma foto ou vídeo ainda"
                  description="As fotos e vídeos das publicações aparecem aqui."
                />
              )
            ) : posts.length === 0 ? (
              <>
                <EmptyState
                  title="Nenhuma publicação ainda"
                  description={
                    isOwner && profile.is_creator
                      ? "Suas publicações aparecem aqui."
                      : profile.is_creator
                        ? "Quando houver publicações, elas aparecem aqui."
                        : "Este perfil não publica conteúdo."
                  }
                  action={
                    isOwner && profile.is_creator ? (
                      <Link href="/estudio/publicar" className={buttonClasses("outline", "sm")}>
                        Nova publicação
                      </Link>
                    ) : undefined
                  }
                />
                {!claro && PAID_FEATURES_ENABLED && profile.is_creator && (
                  <div className="mt-10">{packagesBlock}</div>
                )}
              </>
            ) : (
              <>
                <ul
                  aria-label="Publicações"
                  className="grid grid-cols-2 gap-4 md:grid-cols-4 claro:grid-cols-3 claro:gap-1"
                >
                  <ProfileBatch
                    key={profile.id + tab}
                    creatorId={profile.id}
                    viewerId={user?.id}
                    page={{ posts, next }}
                    batch={1}
                    mediaOnly={false}
                  />
                </ul>
                {!claro && PAID_FEATURES_ENABLED && profile.is_creator && (
                  <div className="mt-10">{packagesBlock}</div>
                )}
              </>
            )}
          </div>

          <aside
            className="flex flex-col gap-5 claro:min-w-0 claro:max-md:px-4 claro:xl:col-start-2 claro:xl:row-span-2 claro:xl:row-start-1"
            aria-label={PAID_FEATURES_ENABLED ? "Assinatura e sobre" : "Sobre"}
          >
            {PAID_FEATURES_ENABLED &&
              profile.is_creator &&
              !isOwner &&
              profile.subscription_price_cents != null && (
                <SubscriptionOffer
                  creatorId={profile.id}
                  name={name}
                  avatarPath={profile.avatar_path}
                  options={subscriptionOptions}
                  subscription={subscription}
                  mobileAction={hasMobileOffer}
                />
              )}
            {claro &&
              PAID_FEATURES_ENABLED &&
              profile.is_creator &&
              packages.length > 0 &&
              tab !== "pacotes" &&
              packagesBlock}
            <section className="rounded-lg border border-border bg-surface-alt p-6 claro:bg-surface claro:shadow-card">
              <h2 className="mb-3 type-feature-title text-ink">Sobre</h2>
              {profile.bio ? (
                !claro && <ExpandableBio text={profile.bio} />
              ) : (
                <p className="type-label font-normal text-ink-muted">
                  Bio pública da criadora, definida no perfil.
                </p>
              )}
              {(typeLabel || categories.length > 0) && (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tipo de perfil e categorias">
                  {typeLabel && (
                    <li>
                      <Link
                        href={explorarHref({ tipo: profile.creator_type ?? undefined })}
                        className="inline-flex h-8 items-center rounded-pill border border-accent px-3 type-caption font-semibold text-accent-text hover:bg-surface"
                      >
                        {typeLabel}
                      </Link>
                    </li>
                  )}
                  {categories.map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={explorarHref({ categoria: c.slug })}
                        className="inline-flex h-8 items-center rounded-pill border border-border px-3 type-caption font-semibold text-ink hover:border-accent"
                      >
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-4 empty:hidden">
                <SocialLinks socials={parseSocials(profile.socials)} />
              </div>
            </section>
            {!isOwner && (
              <ReportButton
                targetType="profile"
                targetId={profile.id}
                loggedIn={Boolean(user)}
                label="Denunciar perfil"
              />
            )}
          </aside>
        </div>
      </div>
      {hasMobileOffer && <div className="h-16 md:hidden" aria-hidden />}
    </AppShell>
  );
}

function ProfileBatch({
  creatorId,
  viewerId,
  page,
  batch,
  mediaOnly,
}: {
  creatorId: string;
  viewerId?: string;
  page: Awaited<ReturnType<typeof getCreatorPosts>>;
  batch: number;
  mediaOnly: boolean;
}) {
  const { posts, next } = page;
  async function load() {
    "use server";
    const user = await getSessionUser();
    if (user?.id !== viewerId || !next) throw new Error("Sessão alterada");
    const more = await getCreatorPosts(creatorId, mediaOnly, next);
    return (
      <ProfileBatch
        creatorId={creatorId}
        viewerId={viewerId}
        page={more}
        batch={batch + 1}
        mediaOnly={mediaOnly}
      />
    );
  }
  return (
    <>
      {mediaOnly ? (
        <MediaGrid posts={posts} />
      ) : (
        posts.map((p) => <ProfilePostTile key={p.id} post={p} />)
      )}
      {next && <LoadMore layout="list" automatic={automaticBatch(batch)} load={load} />}
    </>
  );
}
