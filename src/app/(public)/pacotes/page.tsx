import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpDown, LockOpen } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getSessionUser } from "@/server/auth/session";
import { getOwnedPackageVersions } from "@/features/commerce/queries";
import { PackageMarketCard } from "@/features/packages/PackageMarketCard";
import {
  listMarketPackages,
  type PackageFilter,
  type PackageSort,
} from "@/features/packages/queries";

export const metadata: Metadata = { title: "Pacotes de fotos e vídeos" };

const FILTERS: Array<{ key: PackageFilter; label: string }> = [
  { key: "todos", label: "Todos" },
  { key: "fotos-videos", label: "Fotos + vídeos" },
  { key: "so-fotos", label: "Só fotos" },
  { key: "ate-50", label: "Até R$ 50" },
  { key: "lancamentos", label: "Lançamentos" },
];
const SORTS: Array<{ key: PackageSort; label: string }> = [
  { key: "recentes", label: "Mais recentes" },
  { key: "menor-preco", label: "Menor preço" },
];

const href = (filtro: string, ordem: string) => {
  const p = new URLSearchParams();
  if (filtro !== "todos") p.set("filtro", filtro);
  if (ordem !== "recentes") p.set("ordem", ordem);
  const qs = p.toString();
  return qs ? `/pacotes?${qs}` : "/pacotes";
};

/** Vitrine de pacotes avulsos (canvas "Pacotes"): compra sem assinatura, preço definido pelo criador. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filtro?: string; ordem?: string }>;
}) {
  const { filtro, ordem } = await searchParams;
  const filter = FILTERS.find((f) => f.key === filtro)?.key ?? "todos";
  const sort = SORTS.find((s) => s.key === ordem)?.key ?? "recentes";
  const user = await getSessionUser();
  const [packages, owned] = await Promise.all([
    listMarketPackages({ filter, sort }),
    getOwnedPackageVersions(user?.id),
  ]);
  const nextSort = SORTS[(SORTS.findIndex((s) => s.key === sort) + 1) % SORTS.length]!;

  return (
    <AppShell user={user} active="/explorar">
      <header className="mb-6">
        <h1 className="page-headline text-ink">Pacotes de fotos e vídeos</h1>
        <p className="mt-1 type-body text-ink-muted">
          Coleções exclusivas com preço definido por cada criador.
        </p>
      </header>

      <section className="mb-6 flex items-center gap-5 rounded-lg border border-accent bg-[linear-gradient(90deg,var(--surface-alt),color-mix(in_srgb,var(--rosa-neon)_14%,var(--surface-alt)))] px-8 py-6">
        <LockOpen className="size-9 shrink-0 text-accent" aria-hidden strokeWidth={1.6} />
        <div>
          <h2 className="type-feature-title text-ink">Compre só o que quiser</h2>
          <p className="type-body text-ink-muted">
            Pacotes avulsos não exigem assinatura. Pague uma vez e o pacote fica na sua Biblioteca.
          </p>
        </div>
      </section>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filtros" className="flex flex-wrap gap-3">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={href(f.key, sort)}
              aria-current={f.key === filter ? "page" : undefined}
              className={cn(
                "inline-flex h-11 items-center rounded-pill border px-5 type-label transition",
                f.key === filter
                  ? "border-accent bg-surface-alt text-accent-text shadow-glow-sm"
                  : "border-border text-ink hover:border-accent",
              )}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <Link
          href={href(filter, nextSort.key)}
          aria-label={`Ordenar por ${nextSort.label}`}
          className="inline-flex h-11 items-center gap-2 rounded-pill border border-border px-5 type-label text-ink hover:border-accent"
        >
          <ArrowUpDown className="size-4" aria-hidden />
          {SORTS.find((s) => s.key === sort)!.label}
        </Link>
      </div>

      {packages.length === 0 ? (
        <EmptyState
          title="Nenhum pacote por aqui ainda"
          description="Quando os criadores publicarem pacotes, eles aparecem nesta vitrine."
        />
      ) : (
        <ul className="catalog-grid">
          <ProgressiveItems layout="list" key={filter + sort}>
            {packages.map((p, i) => (
              <li key={p.id} className="flex">
                <div className="flex w-full">
                  <PackageMarketCard pkg={p} index={i} owned={owned.has(p.versionId)} />
                </div>
              </li>
            ))}
          </ProgressiveItems>
        </ul>
      )}
    </AppShell>
  );
}
