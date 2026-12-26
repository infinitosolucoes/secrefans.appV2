import Link from "next/link";
import { BadgeCheck, Crown, Image as ImageIcon, Video } from "lucide-react";
import { MediaPlaceholder } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  formatBRL,
  formatMediaCount,
  PACKAGE_COVER_BUCKET,
  publicImageUrl,
} from "@/features/content/constants";
import { checkoutHref } from "@/features/commerce/constants";
import type { MarketPackage } from "./queries";

const AVATAR_TONES = [
  "from-rosa-claro to-rosa-profundo",
  "from-cinza-roxeado to-rosa-claro",
  "from-rosa-neon to-vinho-borda",
];

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "?";

const chip =
  "inline-flex h-7 items-center gap-1.5 rounded-pill border border-border bg-surface/80 px-2.5 type-caption font-bold text-ink";

/** Card da vitrine de pacotes (canvas "Pacotes"): capa, selo, contagens, criador, título, preço e Comprar. */
export function PackageMarketCard({
  pkg,
  index = 0,
  owned = false,
}: {
  pkg: MarketPackage;
  index?: number;
  owned?: boolean;
}) {
  const cover = publicImageUrl(PACKAGE_COVER_BUCKET, pkg.coverPath);
  const href = `/pacotes/${pkg.id}`;
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border bg-surface-alt p-3.5">
      <Link
        prefetch={false}
        href={href}
        className="relative block aspect-[259/320] overflow-hidden rounded-md border border-border"
        aria-label={`Ver ${pkg.title}`}
      >
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- capa pública escolhida pelo criador
          <img
            src={cover}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <MediaPlaceholder className="absolute inset-0" />
        )}
        {pkg.audience === "subscribers" ? (
          <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-pill border border-accent bg-surface/80 px-3 type-caption font-bold text-accent-text">
            <Crown className="size-3.5" aria-hidden />
            Só assinantes
          </span>
        ) : (
          <span className="absolute top-3 left-3 inline-flex h-7 items-center rounded-pill bg-rosa-profundo px-3 type-caption font-bold text-on-accent">
            Compra avulsa
          </span>
        )}
        <span className="absolute bottom-3 left-3 flex gap-1.5">
          {pkg.photoCount > 0 && (
            <span className={chip}>
              <ImageIcon className="size-3.5" aria-hidden />
              {pkg.photoCount}
            </span>
          )}
          {pkg.videoCount > 0 && (
            <span className={chip}>
              <Video className="size-3.5" aria-hidden />
              {pkg.videoCount}
            </span>
          )}
        </span>
      </Link>
      <Link
        prefetch={false}
        href={`/${pkg.creatorHandle}`}
        className="flex items-center gap-2 type-label text-ink-muted hover:text-ink"
      >
        <span
          aria-hidden
          className={cn(
            "grid size-7 place-items-center rounded-full bg-gradient-to-br text-[10px] font-extrabold text-on-accent",
            AVATAR_TONES[index % AVATAR_TONES.length],
          )}
        >
          {initialsOf(pkg.creatorName)}
        </span>
        <span className="truncate">{pkg.creatorName}</span>
        {pkg.creatorVerified && (
          <BadgeCheck className="size-4 shrink-0 text-accent" aria-label="verificado" />
        )}
      </Link>
      <div>
        <h3 className="type-body-strong text-ink">
          <Link prefetch={false} href={href} className="hover:underline">
            {pkg.title}
          </Link>
        </h3>
        <p className="type-caption text-ink-muted">
          {formatMediaCount(pkg.photoCount, pkg.videoCount)}
        </p>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3">
        <span className="text-[26px] leading-8 font-extrabold text-accent-text">
          {formatBRL(pkg.priceCents)}
        </span>
        {owned ? (
          <Link
            prefetch={false}
            href={`/biblioteca/pacote/${pkg.versionId}`}
            className="inline-flex h-12 items-center rounded-pill border border-border px-6 type-label font-bold text-ink hover:border-accent"
          >
            Abrir
          </Link>
        ) : (
          <Link
            prefetch={false}
            href={pkg.audience === "subscribers" ? href : checkoutHref("pacote", pkg.id)}
            className="inline-flex h-12 items-center rounded-pill bg-rosa-profundo px-6 type-label font-bold text-on-accent shadow-glow-sm hover:brightness-110"
          >
            Comprar
          </Link>
        )}
      </div>
    </article>
  );
}
