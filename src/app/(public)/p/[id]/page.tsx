import { automaticBatch } from "@/lib/pagination";
import { LoadMore } from "@/components/ui/LoadMore";
import { PAGE_SIZE } from "@/features/content/feed-pagination";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { BadgeCheck, Clock, Crown, Lock, LockOpen, Video, Image as ImageIcon } from "lucide-react";
import { createServerSupabase } from "@/server/auth/supabase";
import { formatBRL, formatMediaCount } from "@/features/content/constants";
import { checkoutHref } from "@/features/commerce/constants";
import type { FeedPost } from "@/features/content/queries";
import type { SessionUser } from "@/server/auth/session";
import { Avatar } from "@/components/domain/Avatar";
import { buttonClasses } from "@/components/ui";
import { formatDate, formatRelative } from "@/lib/format";
import { getSessionUser } from "@/server/auth/session";
import { deleteCommentAction } from "@/features/content/actions";
import { CommentForm } from "@/features/content/CommentForm";
import { UUID_RE } from "@/features/content/constants";
import { PostCard } from "@/features/content/PostCard";
import { ReportButton } from "@/features/content/interactions";
import { getComments, getPost } from "@/features/content/queries";

export const metadata: Metadata = { title: "Publicação", robots: { index: false } };

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const [post, user] = await Promise.all([getPost(id), getSessionUser()]);
  if (!post) notFound();

  if (post.visibility === "ppv" && !post.unlocked) {
    const supabase = await createServerSupabase();
    const { data: creator } = await supabase
      .from("public_profiles")
      .select("subscription_price_cents")
      .eq("id", post.creatorId)
      .maybeSingle();
    return (
      <PpvLocked
        post={post}
        user={user}
        subscriptionCents={creator?.subscription_price_cents ?? null}
      />
    );
  }

  const comments = user ? await getComments(post.id) : [];
  return (
    <AppShell user={user}>
      <div className="flex max-w-2xl flex-col gap-6">
        <Link
          href={user ? "/inicio" : `/${post.handle}`}
          className="type-label text-accent-text hover:underline"
        >
          ← {user ? "Voltar ao feed" : `Perfil de @${post.handle}`}
        </Link>
        <PostCard post={post} loggedIn={Boolean(user)} linkToPost={false} viewerId={user?.id} />

        <section aria-labelledby="comentarios" className="flex flex-col gap-4">
          <h2 id="comentarios" className="type-feature-title text-ink">
            Comentários ({post.commentCount})
          </h2>
          {!user ? (
            <p className="type-body text-ink-muted">
              <Link href="/entrar" className="text-accent-text underline">
                Entre
              </Link>{" "}
              para ver e escrever comentários.
            </p>
          ) : (
            <>
              <CommentForm postId={post.id} />
              {comments.length === 0 ? (
                <p className="type-body text-ink-muted">Seja a primeira pessoa a comentar.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  <CommentBatch
                    key={post.id + post.commentCount}
                    viewerId={user.id}
                    postId={post.id}
                    rows={comments}
                    batch={1}
                  />
                </ul>
              )}
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}

/** Publicação PPV bloqueada (canvas "PPV"): área bloqueada à esquerda e cartão de desbloqueio avulso à direita. */
function PpvLocked({
  post,
  user,
  subscriptionCents,
}: {
  post: FeedPost;
  user: SessionUser | null;
  subscriptionCents: number | null;
}) {
  const name = post.displayName || post.handle;
  const firstName = name.split(/\s+/)[0] ?? name;
  const photos = post.mediaCount - post.videoCount;
  const summary = formatMediaCount(photos, post.videoCount);
  const price = formatBRL(post.priceCents);
  return (
    <AppShell user={user} active="/inicio">
      <Link
        href={user ? "/inicio" : `/${post.handle}`}
        className="type-label font-semibold text-accent-text hover:underline"
      >
        ← {user ? "Voltar ao feed" : `Perfil de @${post.handle}`}
      </Link>
      <div className="mt-6 grid gap-6 @[52rem]/page:grid-cols-[minmax(0,1fr)_404px]">
        <div className="min-w-0">
          <div className="grid min-h-[360px] place-items-center rounded-lg border border-border bg-[radial-gradient(70%_70%_at_50%_50%,color-mix(in_srgb,var(--rosa-neon)_8%,var(--surface)),var(--surface)_90%)] p-8 text-center lg:min-h-[470px]">
            <div className="flex flex-col items-center gap-3">
              <Lock className="size-7 text-accent" aria-hidden />
              <p className="type-body-strong text-ink">Conteúdo PPV bloqueado</p>
              <p className="max-w-sm type-caption text-ink-muted">
                A mídia só é carregada depois da compra confirmada.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <Link href={`/${post.handle}`}>
              <Avatar path={post.avatarPath} name={name} size="md" className="size-[52px]" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                href={`/${post.handle}`}
                className="flex items-center gap-1.5 type-body-strong text-ink hover:underline"
              >
                {name}
                {post.creatorVerified && (
                  <BadgeCheck className="size-4 text-accent" aria-label="verificado" />
                )}
              </Link>
              <p className="type-caption text-ink-muted">
                @{post.handle}
                {post.publishedAt && ` · publicado em ${formatDate(post.publishedAt)}`}
              </p>
            </div>
            <span className="inline-flex h-7 items-center rounded-pill bg-rosa-profundo px-3 type-caption font-bold text-on-accent">
              PPV
            </span>
          </div>
          {post.body && <p className="mt-5 whitespace-pre-line type-body text-ink">{post.body}</p>}
        </div>

        <aside className="flex flex-col gap-4" aria-label="Desbloqueio">
          <section className="flex flex-col gap-4 rounded-lg border border-accent bg-surface-alt p-6 shadow-glow-sm">
            <p className="type-label text-ink-muted">Desbloqueio avulso</p>
            <p className="text-[44px] leading-[44px] font-extrabold text-accent-text">{price}</p>
            <ul className="flex flex-col gap-3 type-label text-ink">
              <li className="flex items-center gap-3">
                {post.videoCount > 0 ? (
                  <Video className="size-4 text-accent" aria-hidden />
                ) : (
                  <ImageIcon className="size-4 text-accent" aria-hidden />
                )}
                {summary}
              </li>
              <li className="flex items-center gap-3">
                <Lock className="size-4 text-accent" aria-hidden />
                Acesso apenas para a sua conta
              </li>
              <li className="flex items-center gap-3">
                <Clock className="size-4 text-accent" aria-hidden />
                Preço congelado no pedido
              </li>
            </ul>
            <Link
              href={checkoutHref("ppv", post.id)}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-pill gradient-cta text-lg font-extrabold text-on-accent shadow-glow-lg hover:brightness-110"
            >
              <LockOpen className="size-5" aria-hidden />
              Desbloquear por {price}
            </Link>
            <p className="type-caption text-ink-muted">
              Não exige assinatura. Em caso de estorno, o acesso é revisto conforme a{" "}
              <Link href="/termos" className="text-accent-text underline">
                política de reembolso
              </Link>
              .
            </p>
          </section>
          {subscriptionCents != null && (
            <section className="rounded-lg border border-border bg-surface-alt p-5">
              <div className="flex gap-3">
                <Crown className="mt-1 size-6 shrink-0 text-accent" aria-hidden />
                <div>
                  <h2 className="type-body-strong text-ink">Assine {firstName}</h2>
                  <p className="type-caption text-ink-muted">
                    {formatBRL(subscriptionCents)}/mês · PPV vendido à parte
                  </p>
                </div>
              </div>
              <Link
                href={`/${post.handle}`}
                className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-pill border border-accent type-label font-bold text-ink hover:bg-surface"
              >
                Ver assinatura
              </Link>
            </section>
          )}
        </aside>
      </div>
    </AppShell>
  );
}

function CommentBatch({
  viewerId,
  postId,
  rows,
  batch,
}: {
  viewerId: string;
  postId: string;
  rows: Awaited<ReturnType<typeof getComments>>;
  batch: number;
}) {
  const comments = rows.slice(0, PAGE_SIZE);
  const last = comments.at(-1);
  const position = last && { at: last.createdAt, id: last.id };
  async function load() {
    "use server";
    const user = await getSessionUser();
    if (user?.id !== viewerId || !position) throw new Error("Sessão alterada");
    const more = await getComments(postId, position);
    return <CommentBatch rows={more} viewerId={viewerId} postId={postId} batch={batch + 1} />;
  }
  return (
    <>
      {comments.map((c) => (
        <li key={c.id} className="flex gap-3 rounded-md border border-border bg-surface-alt p-4">
          <Avatar path={null} name={c.authorName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="type-caption text-ink-muted">
              {c.authorHandle ? (
                <Link
                  href={`/${c.authorHandle}`}
                  className="font-semibold text-ink hover:underline"
                >
                  {c.authorName}
                </Link>
              ) : (
                <span className="font-semibold text-ink">{c.authorName}</span>
              )}{" "}
              · {formatRelative(c.createdAt)}
            </p>
            <p className="mt-1 whitespace-pre-line type-body text-ink">{c.body}</p>
          </div>
          <div className="flex shrink-0 items-start">
            {c.authorId === viewerId ? (
              <form action={deleteCommentAction}>
                <input type="hidden" name="commentId" value={c.id} />
                <input type="hidden" name="postId" value={postId} />
                <button type="submit" className={buttonClasses("ghost", "sm")}>
                  Apagar
                </button>
              </form>
            ) : (
              <ReportButton targetType="comment" targetId={c.id} loggedIn />
            )}
          </div>
        </li>
      ))}
      {rows.length > PAGE_SIZE && (
        <LoadMore layout="list" automatic={automaticBatch(batch)} load={load} />
      )}
    </>
  );
}
