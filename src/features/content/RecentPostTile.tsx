import Link from "next/link";
import { Image as ImageIcon, Video } from "lucide-react";
import { MediaPlaceholder } from "@/components/ui";
import { formatDuration } from "./constants";
import type { FeedPost } from "./queries";

const badge =
  "inline-flex h-7 items-center gap-1.5 rounded-md bg-surface/80 px-2.5 type-caption font-bold text-ink";

/** Cartão 2:3 de "Publicações recentes": mídia (ou quadro protegido), contagem/duração e @handle. */
export function RecentPostTile({ post }: { post: FeedPost }) {
  const first = post.unlocked ? post.media[0] : undefined;
  const thumb = first ? (first.kind === "video" ? first.posterUrl : first.url) : null;
  const photos = post.mediaCount - post.videoCount;
  const isVideo = post.videoCount > 0 && photos === 0;
  const duration = first?.kind === "video" ? first.duration : null;
  return (
    <li>
      <Link
        href={`/p/${post.id}`}
        className="group relative block aspect-[190/237] overflow-hidden rounded-md border border-border hover:border-accent"
      >
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada de curta duração
          <img
            src={thumb}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <MediaPlaceholder className="absolute inset-0" />
        )}
        <span className="absolute top-3 left-3 flex gap-1.5">
          {isVideo ? (
            <span className={badge}>
              <Video className="size-3.5" aria-hidden />
              {duration ? formatDuration(duration) : post.videoCount}
            </span>
          ) : (
            <span className={badge}>
              <ImageIcon className="size-3.5" aria-hidden />
              {photos}
            </span>
          )}
        </span>
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-noite to-transparent px-3 pt-8 pb-3 type-label font-bold text-ink">
          @{post.handle}
        </span>
      </Link>
    </li>
  );
}
