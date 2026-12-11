import Link from "next/link";
import { Crown, Image as ImageIcon, Lock, Video } from "lucide-react";
import { MediaPlaceholder } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatBRL, formatDuration } from "./constants";
import type { FeedPost } from "./queries";

const badge =
  "absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-pill border border-border bg-surface/80 px-2.5 type-caption font-bold text-ink";

/**
 * Bloco da grade de publicações do perfil (canvas "Perfil"): mídia liberada com a contagem,
 * ou bloco bloqueado ("Para assinantes" / "PPV · R$ x"). Bloqueado nunca carrega URL da mídia.
 */
export function ProfilePostTile({ post }: { post: FeedPost }) {
  const photos = post.mediaCount - post.videoCount;
  const first = post.unlocked ? post.media[0] : undefined;
  const thumb = first ? (first.kind === "video" ? first.posterUrl : first.url) : null;
  const isVideo = post.videoCount > 0 && photos === 0;
  const ppv = post.visibility === "ppv";
  return (
    <li>
      <Link
        href={`/p/${post.id}`}
        className={cn(
          "relative grid aspect-[203/254] place-items-center overflow-hidden rounded-md border border-border bg-surface hover:border-accent claro:aspect-square",
          !post.unlocked && "claro:locked-preview",
        )}
      >
        {post.unlocked ? (
          <>
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL assinada de curta duração
              <img
                src={thumb}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : post.mediaCount > 0 ? (
              <MediaPlaceholder className="absolute inset-0" />
            ) : (
              <p className="line-clamp-6 px-4 type-label font-normal text-ink">{post.body}</p>
            )}
            {post.mediaCount > 0 && (
              <span className={badge}>
                {isVideo ? (
                  <>
                    <Video className="size-3.5" aria-hidden />
                    {first?.kind === "video" && first.duration
                      ? formatDuration(first.duration)
                      : post.videoCount}
                  </>
                ) : (
                  <>
                    <ImageIcon className="size-3.5" aria-hidden />
                    {photos}
                  </>
                )}
              </span>
            )}
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 px-3 text-center">
            {ppv ? (
              <Lock className="size-6 text-accent" aria-hidden />
            ) : (
              <Crown className="size-6 text-accent" aria-hidden />
            )}
            <span className="type-label font-bold text-ink claro:sr-only">
              {ppv ? `PPV · ${formatBRL(post.priceCents)}` : "Para assinantes"}
            </span>
            {ppv && (
              <span className="type-caption text-ink-muted claro:sr-only">Desbloqueio avulso</span>
            )}
          </span>
        )}
      </Link>
    </li>
  );
}
