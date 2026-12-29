import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { EmptyState, MediaPlaceholder } from "@/components/ui";
import { cn } from "@/lib/cn";
import { BANNER_BUCKET, formatBRL, publicImageUrl } from "@/features/content/constants";
import { FollowButton } from "@/features/content/interactions";
import { Avatar } from "@/components/domain/Avatar";
import { CATEGORIES, creatorTypeLabel } from "./categories";

export interface CreatorSummary {
  id: string | null;
  handle: string | null;
  display_name: string | null;
  is_creator: boolean | null;
  is_verified?: boolean | null;
  avatar_path?: string | null;
  banner_path?: string | null;
  categories?: string[] | null;
  creator_type?: string | null;
  subscription_price_cents?: number | null;
}

/** Monograma sobre degradê rosa, alternando com o tom acinzentado do canvas. */
const AVATAR_TONES = [
  "from-rosa-claro to-rosa-profundo",
  "from-cinza-roxeado to-rosa-claro",
  "from-rosa-neon to-vinho-borda",
  "from-cinza-roxeado to-rosa-claro",
];

/** Grade de criadores (canvas Explorar): capa, avatar, nome verificado, categoria, assinatura e Seguir. */
export function CreatorGrid({
  creators,
  emptyTitle,
  emptyDescription,
  followed,
  viewerId,
}: {
  creators: CreatorSummary[];
  emptyTitle: string;
  emptyDescription?: string;
  followed?: Set<string>;
  viewerId?: string;
}) {
  if (creators.length === 0)
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {creators.map((c, i) => {
        const name = c.display_name || c.handle || "";
        const banner = publicImageUrl(BANNER_BUCKET, c.banner_path);
        const category =
          CATEGORIES.find((k) => k.slug === c.categories?.[0])?.label ??
          creatorTypeLabel(c.creator_type);
        const initials =
          name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w.charAt(0).toUpperCase())
            .join("") || "?";
        return (
          <li
            key={c.handle}
            className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface-alt"
          >
            <div className="relative h-[126px] border-b border-border">
              {banner ? (
                // eslint-disable-next-line @next/next/no-img-element -- banner público
                <img src={banner} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <MediaPlaceholder className="h-full w-full" />
              )}
            </div>
            <div className="relative -mt-9 flex flex-1 flex-col gap-1 px-5 pb-5">
              {c.avatar_path ? (
                <Avatar
                  path={c.avatar_path}
                  name={name}
                  size="lg"
                  className="size-[62px] border-[3px] border-surface-alt"
                />
              ) : (
                <span
                  aria-hidden
                  className={cn(
                    "grid size-[62px] place-items-center rounded-full border-[3px] border-surface-alt bg-gradient-to-br text-xl font-extrabold text-on-accent",
                    AVATAR_TONES[i % AVATAR_TONES.length],
                  )}
                >
                  {initials}
                </span>
              )}
              <Link
                prefetch={false}
                href={`/${c.handle}`}
                className="mt-3 flex items-center gap-1.5 type-body-strong text-ink hover:underline"
              >
                <span className="truncate">{name}</span>
                {c.is_verified && (
                  <BadgeCheck className="size-4 shrink-0 text-accent" aria-label="verificado" />
                )}
              </Link>
              <p className="truncate type-caption text-ink-muted">
                @{c.handle}
                {category && ` · ${category}`}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="type-caption text-ink-muted">
                  {c.subscription_price_cents != null ? (
                    <>
                      Assinatura{" "}
                      <strong className="text-ink">{formatBRL(c.subscription_price_cents)}</strong>
                      /mês
                    </>
                  ) : (
                    "Perfil gratuito"
                  )}
                </p>
                {c.id && c.id !== viewerId && (
                  <FollowButton
                    outline
                    hideIcon
                    creatorId={c.id}
                    following={followed?.has(c.id) ?? false}
                    loggedIn={Boolean(viewerId)}
                  />
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
