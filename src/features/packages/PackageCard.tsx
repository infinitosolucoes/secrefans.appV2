import Link from "next/link";
import { Crown, Lock, Package } from "lucide-react";
import {
  formatBRL,
  formatMediaCount,
  PACKAGE_COVER_BUCKET,
  publicImageUrl,
} from "@/features/content/constants";
import type { PublicPackage } from "./queries";

/** Card de pacote na vitrine do perfil (canvas "Perfil"): prévia protegida, título + preço e "Ver pacote". */
export function PackageCard({
  pkg,
  owned = false,
  isOwner = false,
}: {
  pkg: PublicPackage;
  owned?: boolean;
  isOwner?: boolean;
}) {
  const cover = publicImageUrl(PACKAGE_COVER_BUCKET, pkg.coverPath);
  const href = isOwner
    ? `/estudio/pacotes/${pkg.id}`
    : owned
      ? `/biblioteca/pacote/${pkg.versionId}`
      : `/pacotes/${pkg.id}`;
  return (
    <article className="flex w-full flex-col gap-4 rounded-lg border border-border bg-surface-alt p-4">
      <Link
        prefetch={false}
        href={`/pacotes/${pkg.id}`}
        className="relative grid aspect-[380/215] place-items-center overflow-hidden rounded-md border border-border bg-surface"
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
          <span className="flex flex-col items-center gap-2 type-label font-bold text-ink">
            <Lock className="size-6 text-accent" aria-hidden strokeWidth={1.6} />
            Prévia protegida
          </span>
        )}
        {pkg.audience === "subscribers" && (
          <span className="absolute top-2 left-2 inline-flex h-7 items-center gap-1 rounded-pill border border-accent bg-surface/90 px-2.5 type-caption font-bold text-accent-text">
            <Crown className="size-3.5" aria-hidden />
            Assinantes
          </span>
        )}
      </Link>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="type-body-strong text-ink">{pkg.title}</h3>
          <span className="shrink-0 text-lg font-extrabold text-accent-text">
            {formatBRL(pkg.priceCents)}
          </span>
        </div>
        <p className="type-caption text-ink-muted">
          {formatMediaCount(pkg.photoCount, pkg.videoCount)}
        </p>
      </div>
      <Link
        prefetch={false}
        href={href}
        className="mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-pill bg-rosa-profundo type-label font-bold text-on-accent hover:brightness-110"
      >
        <Package className="size-4" aria-hidden />
        {isOwner ? "Editar pacote" : owned ? "Abrir" : "Ver pacote"}
      </Link>
    </article>
  );
}
