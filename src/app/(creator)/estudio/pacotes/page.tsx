import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import Link from "next/link";
import { LockOpen, Package, Plus, Settings, Wallet } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Alert, buttonClasses, LinkTabs, MediaPlaceholder, StatCard } from "@/components/ui";
import { cn } from "@/lib/cn";
import { requireRole } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import {
  formatBRL,
  formatMediaCount,
  PACKAGE_COVER_BUCKET,
  publicImageUrl,
} from "@/features/content/constants";
import { deletePackageDraftAction, setPackageStatusAction } from "@/features/packages/actions";

export const metadata: Metadata = { title: "Meus Pacotes · Studio" };

const STATUS = {
  draft: { label: "Rascunho", cls: "border-border text-ink-muted" },
  published: { label: "Publicado", cls: "border-success text-success" },
  archived: { label: "Despublicado", cls: "border-warning text-warning" },
  removed: { label: "Retirado pela moderação", cls: "border-danger text-danger" },
} as const;
type Status = keyof typeof STATUS;

const FILTERS = [
  { key: "todos", label: "Todos", match: () => true },
  { key: "publicados", label: "Publicados", match: (s: Status) => s === "published" },
  { key: "rascunhos", label: "Rascunhos", match: (s: Status) => s === "draft" },
  { key: "despublicados", label: "Despublicados", match: (s: Status) => s === "archived" },
] as const;

/** Meus Pacotes (canvas "Meus Pacotes"): resumo, filtros por situação e grade de pacotes. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string; status?: string }>;
}) {
  const user = await requireRole(["creator"], "/estudio/pacotes");
  const { salvo, status } = await searchParams;
  const filter = FILTERS.find((f) => f.key === status) ?? FILTERS[0];
  const supabase = await createServerSupabase();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const [{ data: packages }, { data: sales }] = await Promise.all([
    supabase
      .from("packages")
      .select(
        "id, status, current_version_id, updated_at, removed_reason, package_versions!package_versions_package_id_fkey(id, version, status, title, price_cents, cover_path, package_items(kind))",
      )
      .eq("creator_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase
      .from("orders")
      .select("target_id, gross_cents, creator_net_cents, paid_at, created_at")
      .eq("creator_id", user.id)
      .eq("kind", "package")
      .eq("status", "paid")
      .limit(2000),
  ]);

  const rows = (packages ?? []).map((p) => {
    const versions = p.package_versions ?? [];
    const draft = versions.find((v) => v.status === "draft");
    const published = versions.find((v) => v.status === "published");
    const shown = draft ?? published ?? versions[0];
    const items = shown?.package_items ?? [];
    return {
      id: p.id,
      status: p.status as Status,
      everPublished: Boolean(p.current_version_id),
      title: shown?.title ?? "(sem título)",
      price: shown?.price_cents ?? 0,
      cover: publicImageUrl(PACKAGE_COVER_BUCKET, shown?.cover_path),
      photos: items.filter((i) => i.kind === "image").length,
      videos: items.filter((i) => i.kind === "video").length,
      versionIds: versions.map((v) => v.id),
      removedReason: p.removed_reason,
    };
  });

  const salesByVersion = new Map<string, number>();
  for (const o of sales ?? [])
    salesByVersion.set(o.target_id, (salesByVersion.get(o.target_id) ?? 0) + 1);
  const salesOf = (versionIds: string[]) =>
    versionIds.reduce((t, id) => t + (salesByVersion.get(id) ?? 0), 0);

  const inMonth = (sales ?? []).filter((o) => new Date(o.paid_at ?? o.created_at) >= monthStart);
  const monthNet = inMonth.reduce((t, o) => t + o.creator_net_cents, 0);
  const monthGross = inMonth.reduce((t, o) => t + o.gross_cents, 0);
  const published = rows.filter((r) => r.status === "published").length;
  const count = (f: (typeof FILTERS)[number]) => rows.filter((r) => f.match(r.status)).length;
  const visible = rows.filter((r) => filter.match(r.status));
  const href = (k: string) => (k === "todos" ? "/estudio/pacotes" : `/estudio/pacotes?status=${k}`);

  return (
    <AppShell user={user} active="/estudio/pacotes">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-headline text-ink">Meus Pacotes</h1>
          <p className="mt-1 type-body text-ink-muted">
            Monte coleções de fotos e vídeos e venda de forma avulsa, com o seu preço.
          </p>
        </div>
        <Link href="/estudio/pacotes/novo" className={buttonClasses("primary", "md")}>
          <Plus className="size-4" aria-hidden />
          Criar novo pacote
        </Link>
      </header>

      {salvo && (
        <div className="mb-6">
          <Alert tone="success">
            {salvo === "publicado" ? "Pacote publicado." : "Rascunho do pacote salvo."}
          </Alert>
        </div>
      )}

      <div className="mb-8 metric-grid">
        <StatCard
          label="Pacotes publicados"
          icon={Package}
          value={String(published)}
          hint={`${rows.length} no total`}
        />
        <StatCard
          label="Vendas avulsas (mês)"
          icon={LockOpen}
          value={String(inMonth.length)}
          hint={`Ticket médio ${formatBRL(inMonth.length ? Math.round(monthGross / inMonth.length) : 0)}`}
        />
        <StatCard
          label="Receita líquida de pacotes"
          icon={Wallet}
          accent
          value={formatBRL(monthNet)}
          hint="Após comissão e taxas"
        />
      </div>

      <div className="mb-6">
        <LinkTabs
          items={FILTERS.map((f) => ({ href: href(f.key), label: `${f.label} (${count(f)})` }))}
          active={href(filter.key)}
        />
      </div>

      <ul className="catalog-grid">
        <li>
          <Link
            href="/estudio/pacotes/novo"
            className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-accent bg-surface-alt/50 p-6 text-center hover:bg-surface-alt"
          >
            <span className="grid size-16 place-items-center rounded-full border border-accent text-accent shadow-glow-sm">
              <Plus className="size-7" aria-hidden />
            </span>
            <span className="type-body-strong text-ink">Criar novo pacote</span>
            <span className="type-label font-normal text-ink-muted">
              Fotos, vídeos e preço definido por você
            </span>
          </Link>
        </li>
        <ProgressiveItems layout="list" key={filter.key}>
          {visible.map((r) => {
            const n = salesOf(r.versionIds);
            return (
              <li
                key={r.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface-alt p-3.5"
              >
                <div className="relative aspect-[258/320] overflow-hidden rounded-md border border-border">
                  {r.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element -- capa pública escolhida pelo criador
                    <img
                      src={r.cover}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <MediaPlaceholder className="absolute inset-0" />
                  )}
                  <span
                    className={cn(
                      "absolute top-3 left-3 inline-flex h-7 items-center rounded-pill border bg-surface/80 px-3 type-caption font-bold",
                      STATUS[r.status].cls,
                    )}
                  >
                    {STATUS[r.status].label}
                  </span>
                  {r.status !== "removed" && (
                    <Link
                      href={`/estudio/pacotes/${r.id}`}
                      aria-label={`Editar ${r.title}`}
                      className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-surface/90 text-ink hover:text-accent-text"
                    >
                      <Settings className="size-4" aria-hidden />
                    </Link>
                  )}
                </div>
                <div>
                  <h2 className="type-body-strong text-ink">{r.title}</h2>
                  <p className="type-caption text-ink-muted">
                    {formatMediaCount(r.photos, r.videos)}
                  </p>
                  {r.status === "removed" && r.removedReason && (
                    <p className="mt-1 type-caption text-ink-muted">Motivo: {r.removedReason}</p>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3">
                  <span className="text-[26px] leading-8 font-extrabold text-accent-text">
                    {formatBRL(r.price)}
                  </span>
                  <span className="type-caption text-ink-muted">
                    {n > 0 ? `${n} ${n === 1 ? "venda" : "vendas"}` : "Sem vendas"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {(r.status === "published" || r.status === "archived") && (
                    <form action={setPackageStatusAction}>
                      <input type="hidden" name="packageId" value={r.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={r.status === "published" ? "archived" : "published"}
                      />
                      <button
                        type="submit"
                        className="type-caption font-semibold text-ink-muted hover:text-ink"
                      >
                        {r.status === "published" ? "Despublicar" : "Reativar"}
                      </button>
                    </form>
                  )}
                  {!r.everPublished && (
                    <form action={deletePackageDraftAction}>
                      <input type="hidden" name="packageId" value={r.id} />
                      <button
                        type="submit"
                        className="type-caption font-semibold text-danger hover:underline"
                      >
                        Excluir rascunho
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ProgressiveItems>
      </ul>

      <p className="mt-8 type-label font-normal text-ink-muted">
        Alterar um pacote publicado cria uma nova versão. Quem já comprou mantém acesso à versão
        adquirida.
      </p>
    </AppShell>
  );
}
