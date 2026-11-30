import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  Check,
  Crown,
  History,
  Image as ImageIcon,
  Lock,
  Package,
  Video,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { MediaPlaceholder } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { getSessionUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import {
  formatBRL,
  formatMediaCount,
  PACKAGE_COVER_BUCKET,
  publicImageUrl,
  UUID_RE,
} from "@/features/content/constants";
import { ReportButton } from "@/features/content/interactions";
import { checkoutHref } from "@/features/commerce/constants";
import { getOwnedPackageVersions } from "@/features/commerce/queries";
import { initialsOf } from "@/features/packages/PackageMarketCard";
import { getCreatorPackages, getMarketPackage } from "@/features/packages/queries";
import { CATEGORIES } from "@/features/discovery/categories";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const pkg = UUID_RE.test(id) ? await getMarketPackage(id) : null;
  return { title: pkg ? `${pkg.title} · ${pkg.creatorName}` : "Pacote não encontrado" };
}

/** Detalhe público do pacote (canvas "Pacote"): vitrine, o que vem, compra avulsa e mais do criador. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const pkg = await getMarketPackage(id);
  if (!pkg) notFound();
  const user = await getSessionUser();
  const supabase = await createServerSupabase();
  const [owned, others, { data: creator }] = await Promise.all([
    getOwnedPackageVersions(user?.id),
    getCreatorPackages(pkg.creatorId),
    supabase
      .from("public_profiles")
      .select("subscription_price_cents")
      .eq("id", pkg.creatorId)
      .maybeSingle(),
  ]);
  const isOwn = user?.id === pkg.creatorId;
  const isOwned = owned.has(pkg.versionId);
  const cover = publicImageUrl(PACKAGE_COVER_BUCKET, pkg.coverPath);
  const category = CATEGORIES.find((c) => c.slug === pkg.category)?.label;
  const firstName = pkg.creatorName.split(/\s+/)[0] ?? pkg.creatorName;
  const more = others.filter((o) => o.id !== pkg.id).slice(0, 3);
  const lockedTiles = Math.min(4, Math.max(0, pkg.photoCount + pkg.videoCount - 1));
  const included = [
    pkg.photoCount > 0 && {
      icon: ImageIcon,
      label: `${pkg.photoCount} ${pkg.photoCount === 1 ? "foto" : "fotos"}`,
      note: "alta resolução",
    },
    pkg.videoCount > 0 && {
      icon: Video,
      label: `${pkg.videoCount} ${pkg.videoCount === 1 ? "vídeo" : "vídeos"}`,
      note: "",
    },
    {
      icon: History,
      label: `Versão ${pkg.version}`,
      note: pkg.publishedAt ? `atualizada em ${formatDate(pkg.publishedAt)}` : "",
    },
  ].filter(Boolean) as Array<{ icon: typeof Package; label: string; note: string }>;

  return (
    <AppShell user={user} active="/explorar">
      <Link href="/pacotes" className="type-label font-semibold text-accent-text hover:underline">
        ← Pacotes
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_368px]">
        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[2.15fr_1fr_1fr]">
            <div className="relative col-span-2 row-span-3 min-h-[320px] overflow-hidden rounded-md border border-border sm:col-span-1 sm:min-h-[510px]">
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element -- capa pública escolhida pelo criador
                <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <MediaPlaceholder className="absolute inset-0" />
              )}
              <span className="absolute top-3 left-3 inline-flex h-7 items-center rounded-pill border border-border bg-surface/80 px-3 type-caption font-bold text-ink">
                Capa
              </span>
            </div>
            {Array.from({ length: lockedTiles }, (_, i) => (
              <div
                key={i}
                className="grid aspect-square place-items-center rounded-md border border-border bg-surface"
              >
                <Lock className="size-6 text-accent" aria-hidden strokeWidth={1.6} />
              </div>
            ))}
          </div>
          <p className="mt-5 flex items-center gap-2 type-caption text-ink-muted">
            <Lock className="size-3.5" aria-hidden />
            As prévias são liberadas pela criadora. O restante só é carregado depois da compra
            confirmada.
          </p>

          <p className="mt-8 type-caption text-ink-muted">Pacote</p>
          <h1 className="text-[34px] leading-10 font-extrabold text-ink">{pkg.title}</h1>
          <Link href={`/${pkg.creatorHandle}`} className="mt-3 inline-flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-rosa-claro to-rosa-profundo type-caption font-extrabold text-on-accent"
            >
              {initialsOf(pkg.creatorName)}
            </span>
            <span className="type-body-strong text-ink">{pkg.creatorName}</span>
            {pkg.creatorVerified && (
              <BadgeCheck className="size-4 text-accent" aria-label="verificado" />
            )}
            {category && <span className="type-caption text-ink-muted">· {category}</span>}
          </Link>
          {pkg.description && (
            <p className="mt-4 max-w-2xl whitespace-pre-line type-body text-ink-muted">
              {pkg.description}
            </p>
          )}

          <section className="mt-6 rounded-lg border border-border bg-surface-alt p-6">
            <h2 className="mb-2 type-feature-title text-ink">O que vem no pacote</h2>
            <ul className="divide-y divide-border">
              {included.map(({ icon: Icon, label, note }) => (
                <li key={label} className="flex items-center gap-3 py-4 type-label">
                  <Icon className="size-5 text-accent" aria-hidden />
                  <span className="text-ink">{label}</span>
                  {note && <span className="ml-auto text-ink-muted">{note}</span>}
                </li>
              ))}
            </ul>
          </section>

          {more.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 type-feature-title text-ink">Mais pacotes de {firstName}</h2>
              <ul className="grid gap-4 sm:grid-cols-3">
                {more.map((m) => (
                  <li key={m.id}>
                    <Link href={`/pacotes/${m.id}`} className="group block">
                      <div className="relative aspect-[253/315] overflow-hidden rounded-md border border-border group-hover:border-accent">
                        {m.coverPath ? (
                          // eslint-disable-next-line @next/next/no-img-element -- capa pública
                          <img
                            src={publicImageUrl(PACKAGE_COVER_BUCKET, m.coverPath) ?? ""}
                            alt=""
                            className="absolute inset-0 h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <MediaPlaceholder className="absolute inset-0" />
                        )}
                      </div>
                      <p className="mt-3 type-label font-bold text-ink">{m.title}</p>
                      <p className="type-caption text-ink-muted">
                        {formatMediaCount(m.photoCount, m.videoCount)} ·{" "}
                        <span className="font-bold text-accent-text">
                          {formatBRL(m.priceCents)}
                        </span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-5" aria-label="Compra">
          <section className="flex flex-col gap-4 rounded-lg border border-accent bg-surface-alt p-6 shadow-glow-sm">
            <span className="inline-flex h-7 items-center self-start rounded-pill bg-rosa-profundo px-3 type-caption font-bold text-on-accent">
              {pkg.audience === "subscribers"
                ? "Exclusivo para assinantes"
                : "Compra avulsa · não exige assinatura"}
            </span>
            <p className="flex items-end gap-3">
              <span className="text-[44px] leading-[44px] font-extrabold text-accent-text">
                {formatBRL(pkg.priceCents)}
              </span>
              <span className="pb-1 type-label text-ink-muted">pagamento único</span>
            </p>
            <ul className="flex flex-col gap-3 type-label">
              {[
                formatMediaCount(pkg.photoCount, pkg.videoCount).replace(" · ", " e "),
                "Acesso liberado após o pagamento confirmado",
                "Fica salvo na sua Biblioteca",
                "Sua versão não muda se o pacote for atualizado",
              ].map((t) => (
                <li key={t} className="flex gap-3 text-ink">
                  <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
            {isOwn ? (
              <Link
                href={`/estudio/pacotes/${pkg.id}`}
                className="inline-flex h-14 items-center justify-center rounded-pill border border-border type-body-strong text-ink hover:border-accent"
              >
                Editar este pacote
              </Link>
            ) : isOwned ? (
              <Link
                href={`/biblioteca/pacote/${pkg.versionId}`}
                className="inline-flex h-14 items-center justify-center gap-2 rounded-pill gradient-cta type-body-strong text-on-accent shadow-glow-lg"
              >
                Abrir na Biblioteca
              </Link>
            ) : (
              <Link
                href={checkoutHref("pacote", pkg.id)}
                className="inline-flex h-14 items-center justify-center gap-2 rounded-pill gradient-cta text-lg font-extrabold text-on-accent shadow-glow-lg hover:brightness-110"
              >
                <Package className="size-5" aria-hidden />
                Comprar por {formatBRL(pkg.priceCents)}
              </Link>
            )}
            <p className="type-caption text-ink-muted">
              Pix ou cartão. Reembolso e estorno seguem a{" "}
              <Link href="/termos" className="text-accent-text underline">
                política de compras
              </Link>
              .
            </p>
          </section>

          {creator?.subscription_price_cents != null && !isOwn && (
            <section className="rounded-lg border border-border bg-surface-alt p-5">
              <div className="flex gap-3">
                <Crown className="mt-1 size-6 shrink-0 text-accent" aria-hidden />
                <div>
                  <h2 className="type-body-strong text-ink">Quer mais de {firstName}?</h2>
                  <p className="type-caption text-ink-muted">
                    Assinatura {formatBRL(creator.subscription_price_cents)}/mês · pacotes vendidos
                    à parte
                  </p>
                </div>
              </div>
              <Link
                href={`/${pkg.creatorHandle}`}
                className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-pill border border-border type-label font-bold text-ink hover:border-accent"
              >
                Ver assinatura
              </Link>
            </section>
          )}
          {!isOwn && (
            <ReportButton
              targetType="profile"
              targetId={pkg.creatorId}
              loggedIn={Boolean(user)}
              label="Denunciar criador"
            />
          )}
        </aside>
      </div>
    </AppShell>
  );
}
