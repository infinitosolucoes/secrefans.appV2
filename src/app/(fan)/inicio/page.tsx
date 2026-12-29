import type { Metadata } from "next";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import Link from "next/link";
import { Megaphone, Package } from "lucide-react";
import { Placement } from "@/features/ads/Placement";
import { Fragment } from "react";
import { AppShell, BecomeCreatorCard } from "@/components/layout/AppShell";
import { Avatar } from "@/components/domain/Avatar";
import { Alert, buttonClasses, EmptyState, LinkTabs } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { MediaGallery, PostCard } from "@/features/content/PostCard";
import { FollowButton } from "@/features/content/interactions";
import { getFeed } from "@/features/content/queries";
import { getPlatformFeed } from "@/features/super-admin/platform-feed-queries";
import { formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "Feed" };

const TABS = [
  { tab: "seguindo", label: "Seguindo" },
  { tab: "para-voce", label: "Para você" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; erro?: string; senha?: string }>;
}) {
  const user = await requireUser("/inicio");
  const { aba, erro, senha } = await searchParams;
  const tab = aba === "para-voce" ? "para-voce" : "seguindo";
  const supabase = await createServerSupabase();

  const [{ posts, followingCount }, { data: suggestions }, platformPosts] =
    await Promise.all([
      getFeed({ tab, userId: user.id }),
      supabase
        .from("public_profiles")
        .select("id, handle, display_name, avatar_path")
        .eq("is_creator", true)
        .neq("id", user.id)
        .order("created_at", { ascending: false })
        .limit(12),
      getPlatformFeed(supabase),
    ]);
  const entries = [
    ...posts.map((post) => ({
      kind: "creator" as const,
      post,
      publishedAt: post.publishedAt ?? "",
    })),
    ...platformPosts.map((post) => ({
      kind: "platform" as const,
      post,
      publishedAt: post.published_at,
    })),
  ].sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
  const { data: myFollows } = await supabase
    .from("follows")
    .select("creator_id")
    .eq("follower_id", user.id);
  const followed = new Set((myFollows ?? []).map((f) => f.creator_id));
  const suggested = (suggestions ?? []).filter((s) => s.id && !followed.has(s.id)).slice(0, 4);
  const href = (t: string) => (t === "seguindo" ? "/inicio" : `/inicio?aba=${t}`);

  return (
    <AppShell user={user} active="/inicio">
      <div className="mx-auto flex max-w-[46rem] flex-col gap-6 @[58rem]/page:max-w-[68rem] @[58rem]/page:flex-row claro:max-w-[984px]">
        <div className="min-w-0 flex-1 claro:mx-auto claro:w-full claro:max-w-[640px]">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 claro:mb-4">
            <h1 className="page-headline text-ink claro:sr-only">Feed</h1>
            <LinkTabs
              items={TABS.map((t) => ({ href: href(t.tab), label: t.label }))}
              active={href(tab)}
            />
          </div>
          <div className="flex flex-col gap-4">
            {!PAID_FEATURES_ENABLED && (
              <section
                aria-labelledby="aviso-versao-gratuita"
                className="flex items-start gap-3 rounded-lg border border-accent bg-[linear-gradient(105deg,var(--surface-alt)_35%,color-mix(in_srgb,var(--rosa-neon)_18%,var(--surface-alt)))] p-5 shadow-glow-sm sm:gap-5 sm:p-6 claro:border-border claro:bg-surface claro:bg-none claro:shadow-card"
              >
                <div className="grid size-11 shrink-0 place-items-center rounded-full border border-accent bg-surface text-accent-text">
                  <Megaphone className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 id="aviso-versao-gratuita" className="type-feature-title text-ink">
                    Você já pode usar o SecretFans de graça
                  </h2>
                  <p className="mt-1 type-body text-ink-muted">
                    Acompanhe criadores, veja publicações gratuitas e troque mensagens. Assinaturas,
                    compras de conteúdo e mimos ainda não estão disponíveis. Essas opções chegam em
                    breve.
                  </p>
                </div>
              </section>
            )}
            {erro === "sem-permissao" && (
              <Alert tone="error" title="Acesso negado">
                Você não tem permissão para acessar aquela área.
              </Alert>
            )}
            {senha === "alterada" && (
              <Alert tone="success">Senha alterada. As outras sessões foram encerradas.</Alert>
            )}
            {user.creatorIntent && !user.roles.includes("creator") && (
              <Alert tone="info" title="Conclua sua verificação">
                {PAID_FEATURES_ENABLED
                  ? "Para publicar e receber, confirme sua identidade."
                  : "Para publicar, confirme sua identidade."}{" "}
                <Link href="/estudio/verificacao" className="text-accent-text underline">
                  Verificar agora
                </Link>
              </Alert>
            )}
            {entries.length === 0 ? (
              <EmptyState
                title={
                  tab === "seguindo" && followingCount === 0
                    ? "Siga criadores para montar seu feed"
                    : "Nada por aqui ainda"
                }
                description={
                  tab === "seguindo"
                    ? "As publicações de quem você segue aparecem aqui."
                    : "Novas publicações dos criadores aparecem aqui."
                }
                action={
                  <Link href="/explorar" className={buttonClasses("outline", "sm")}>
                    Explorar criadores
                  </Link>
                }
              />
            ) : (
              entries.map(({ kind, post, publishedAt },index) => <Fragment key={kind+post.id}>{
                kind === "creator" ? (
                  <PostCard key={`creator-${post.id}`} post={post} loggedIn viewerId={user.id} />
                ) : (
                  <article
                    key={`platform-${post.id}`}
                    className="rounded-lg border border-border bg-surface-alt p-5 claro:bg-surface claro:shadow-card"
                  >
                    <header className="mb-3 flex items-center gap-2 type-label text-ink-muted">
                      <Megaphone className="size-4 text-accent-text" aria-hidden />
                      <span className="font-semibold text-ink">Equipe SecretFans</span>
                      <time dateTime={publishedAt} className="ml-auto type-caption">
                        {formatRelative(publishedAt)}
                      </time>
                    </header>
                    <h2 className="type-feature-title text-ink [overflow-wrap:anywhere]">
                      {post.title}
                    </h2>
                    {post.body && (
                      <p className="mt-2 whitespace-pre-wrap type-body text-ink [overflow-wrap:anywhere]">
                        {post.body}
                      </p>
                    )}
                    <MediaGallery media={post.media} className="mt-3" />
                  </article>
                )}{tab==="para-voce" && (index+1)%8===0 && <Placement slot="feed"/>}</Fragment>
              )
            )}
          </div>
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 @[58rem]/page:w-80 claro:mx-auto claro:max-w-[640px]" aria-label="Sugestões">
          <div className="hidden @[58rem]/page:block"><Placement slot="sidebar"/></div>
          {suggested.length > 0 && (
            <section className="rounded-lg border border-border bg-surface-alt p-5 claro:bg-surface claro:shadow-card">
              <h2 className="mb-5 type-feature-title text-ink">Sugestões para você</h2>
              <ul className="flex flex-col gap-5">
                {suggested.map((s) => (
                  <li key={s.id} className="flex items-center gap-3">
                    <Avatar
                      path={s.avatar_path}
                      name={s.display_name || s.handle || ""}
                      size="sm"
                    />
                    <Link href={`/${s.handle}`} className="min-w-0 flex-1 hover:underline claro:flex claro:min-h-11 claro:flex-col claro:justify-center">
                      <span className="block truncate type-label font-semibold text-ink">
                        {s.display_name || s.handle}
                      </span>
                      <span className="block truncate type-caption text-ink-muted">
                        @{s.handle}
                      </span>
                    </Link>
                    <FollowButton link creatorId={s.id!} following={false} loggedIn />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {PAID_FEATURES_ENABLED && (
            <section className="rounded-lg border border-border bg-surface-alt p-5 claro:bg-surface claro:shadow-card">
              <h2 className="type-feature-title text-ink">Sua biblioteca</h2>
              <p className="mt-2 type-label font-normal text-ink-muted">
                Tudo que você comprou fica salvo, na versão adquirida.
              </p>
              <Link
                href="/biblioteca"
                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-pill border border-border type-label font-bold text-ink hover:border-accent"
              >
                <Package className="size-4" aria-hidden />
                Abrir biblioteca
              </Link>
            </section>
          )}
          {!user.roles.includes("creator") && (
            <div className="hidden claro:block"><BecomeCreatorCard user={user} /></div>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
