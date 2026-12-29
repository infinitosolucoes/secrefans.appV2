import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import {
  ChartNoAxesColumn,
  Clock,
  Lock,
  LockOpen,
  Package,
  Percent,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  buttonClasses,
  Card,
  CardTitle,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { Table, Td, THead, Tr } from "@/components/ui/Table";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { formatBRL } from "@/features/content/constants";
import { formatPercent, ORDER_STATUS, type OrderStatus } from "@/features/commerce/constants";

export const metadata: Metadata = { title: "Visão geral · Studio" };

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const PKG_STATUS = {
  published: { label: "Publicado", tone: "success" },
  draft: { label: "Rascunho", tone: "neutral" },
  archived: { label: "Despublicado", tone: "warning" },
  removed: { label: "Retirado", tone: "danger" },
} as const;

/** Visão geral do Studio (canvas "Visão geral"): indicadores, receita por mês, destaques e vendas recentes. */
export default async function Page() {
  const user = await requireUser("/estudio");
  const isCreator = user.roles.includes("creator");
  if (isCreator && !PAID_FEATURES_ENABLED) redirect("/estudio/publicacoes");

  if (!isCreator)
    return (
      <AppShell user={user} active="/estudio">
        <PageHeader eyebrow="Para criadores" title="Creator Studio" />
        <Card>
          <Lock className="mb-2 size-6 text-accent-text" aria-hidden />
          <CardTitle>Verifique sua identidade para começar</CardTitle>
          <p className="mt-2 type-body text-ink-muted">
            A publicação fica disponível após a aprovação da sua verificação.
          </p>
          <Link href="/estudio/verificacao" className={`${buttonClasses("primary", "md")} mt-4`}>
            Iniciar verificação
          </Link>
        </Card>
      </AppShell>
    );

  const supabase = await createServerSupabase();
  const now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString();
  const [{ data: orders }, { data: subs }, { data: pkgs }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, kind, target_id, description, gross_cents, commission_bps, commission_cents, external_fees_cents, creator_net_cents, commission_rule_version, status, paid_at, created_at",
      )
      .eq("creator_id", user.id)
      .in("status", ["paid", "refunded", "chargeback"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("subscriptions").select("status, current_period_end").eq("creator_id", user.id),
    supabase
      .from("packages")
      .select(
        "id, status, package_versions!package_versions_package_id_fkey(id, version, status, title, cover_path)",
      )
      .eq("creator_id", user.id)
      .limit(100),
  ]);

  const all = orders ?? [];
  const paid = all.filter((o) => o.status === "paid");
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const inMonth = paid.filter((o) => new Date(o.paid_at ?? o.created_at) >= monthStart);
  const sum = (rows: typeof paid, k: "gross_cents" | "commission_cents" | "creator_net_cents") =>
    rows.reduce((t, o) => t + o[k], 0);
  const ppv = inMonth.filter((o) => o.kind === "ppv");
  const pacotes = inMonth.filter((o) => o.kind === "package");
  const avg = (rows: typeof paid) =>
    rows.length ? Math.round(sum(rows, "gross_cents") / rows.length) : 0;
  const activeSubs = (subs ?? []).filter(
    (s) => s.status !== "expired" && new Date(s.current_period_end) > now,
  ).length;
  const rateBps = paid[0]?.commission_bps;
  const ruleVersion = paid[0]?.commission_rule_version;

  // Receita líquida dos últimos 6 meses (mês atual por último).
  const series = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const cents = sum(
      paid.filter((o) => {
        const t = new Date(o.paid_at ?? o.created_at);
        return t >= d && t < next;
      }),
      "creator_net_cents",
    );
    return { label: MONTHS[d.getMonth()]!, cents };
  });
  const max = Math.max(1, ...series.map((s) => s.cents));

  // Pacotes em destaque: mais vendidos primeiro.
  const salesByVersion = new Map<string, number>();
  for (const o of paid)
    if (o.kind === "package")
      salesByVersion.set(o.target_id, (salesByVersion.get(o.target_id) ?? 0) + 1);
  const featured = (pkgs ?? [])
    .map((p) => {
      const versions = p.package_versions ?? [];
      const v =
        versions.find((x) => x.status === "published") ??
        versions.find((x) => x.status === "draft") ??
        versions[0];
      return {
        id: p.id,
        title: v?.title ?? "(sem título)",
        status: p.status as keyof typeof PKG_STATUS,
        sales: versions.reduce((t, x) => t + (salesByVersion.get(x.id) ?? 0), 0),
      };
    })
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 3);

  const recent = all.slice(0, 5);

  return (
    <AppShell user={user} active="/estudio">
      <PageHeader
        title="Visão geral"
        description={`Resumo da sua operação em ${MONTH_NAMES[now.getMonth()]} de ${now.getFullYear()}`}
        actions={
          <div className="flex flex-wrap gap-3">
            <Link href="/estudio/pacotes/novo" className={buttonClasses("primary", "md")}>
              <Package className="size-4" aria-hidden />
              Novo pacote
            </Link>
            <span className="inline-flex h-11 items-center gap-2 rounded-pill border border-border bg-surface-alt px-6 type-label font-bold text-ink">
              <Clock className="size-4" aria-hidden />
              Mês atual
            </span>
          </div>
        }
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Receita bruta"
          icon={ChartNoAxesColumn}
          value={formatBRL(sum(inMonth, "gross_cents"))}
          hint="Assinaturas, PPV, pacotes e mimos"
        />
        <StatCard
          label="Comissão Secretfans"
          icon={Percent}
          value={`− ${formatBRL(sum(inMonth, "commission_cents"))}`}
          hint={
            rateBps != null ? `${formatPercent(rateBps)} · regra v${ruleVersion}` : "Regra vigente"
          }
        />
        <StatCard
          label="Receita líquida"
          icon={Wallet}
          accent
          value={formatBRL(sum(inMonth, "creator_net_cents"))}
          hint="Após comissão e taxas externas"
        />
        <StatCard
          label="Assinantes ativos"
          icon={Users}
          value={String(activeSubs)}
          hint="Inclui cancelados até o fim do período"
        />
        <StatCard
          label="Vendas PPV"
          icon={LockOpen}
          value={String(ppv.length)}
          hint={`Ticket médio ${formatBRL(avg(ppv))}`}
        />
        <StatCard
          label="Pacotes vendidos"
          icon={Package}
          value={String(pacotes.length)}
          hint={`Ticket médio ${formatBRL(avg(pacotes))}`}
        />
      </div>

      <div className="mb-8 grid gap-6 @[52rem]/page:grid-cols-[minmax(0,1fr)_320px]">
        <section
          className="rounded-lg border border-border bg-surface-alt p-6"
          aria-labelledby="receita-mes"
        >
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 id="receita-mes" className="type-feature-title text-ink">
              Receita líquida por mês
            </h2>
            <span className="type-caption text-ink-muted">
              {series[0]!.label} — {series[5]!.label}
            </span>
          </div>
          <ol className="flex h-52 items-end justify-between gap-3">
            {series.map((s, i) => (
              <li
                key={s.label}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
              >
                <div
                  role="img"
                  aria-label={`${s.label}: ${formatBRL(s.cents)}`}
                  title={formatBRL(s.cents)}
                  style={{ height: `${Math.max(4, Math.round((s.cents / max) * 100))}%` }}
                  className={
                    i === 5
                      ? "w-full max-w-12 rounded-t-md bg-gradient-to-t from-rosa-profundo to-rosa-claro shadow-glow-sm"
                      : "w-full max-w-12 rounded-t-md bg-gradient-to-t from-rosa-profundo/70 to-rosa-claro/60"
                  }
                />
                <span className="type-caption text-ink-muted">{s.label}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="rounded-lg border border-border bg-surface-alt p-6"
          aria-labelledby="destaques"
        >
          <h2 id="destaques" className="mb-4 type-feature-title text-ink">
            Pacotes em destaque
          </h2>
          {featured.length === 0 ? (
            <p className="type-body text-ink-muted">Você ainda não criou pacotes.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {featured.map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="grid size-14 shrink-0 place-items-center rounded-md border border-border bg-[radial-gradient(80%_80%_at_50%_35%,var(--brand-deep),var(--surface)_85%)]">
                    <Lock className="size-5 text-accent" aria-hidden strokeWidth={1.6} />
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/estudio/pacotes/${p.id}`}
                      className="block truncate type-label font-bold text-ink hover:underline"
                    >
                      {p.title}
                    </Link>
                    <p className="flex items-center gap-2 type-caption text-ink-muted">
                      {p.sales ? `${p.sales} vendas` : "— vendas"} ·
                      <Badge tone={PKG_STATUS[p.status]?.tone ?? "neutral"}>
                        {PKG_STATUS[p.status]?.label ?? p.status}
                      </Badge>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/estudio/pacotes"
            className={`${buttonClasses("secondary", "md", true)} mt-5`}
          >
            Gerenciar pacotes
          </Link>
        </section>
      </div>

      <section aria-labelledby="vendas-recentes">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="vendas-recentes" className="type-feature-title text-ink">
            Vendas recentes
          </h2>
          <Link href="/estudio/financeiro" className="type-label text-accent-text hover:underline">
            Ver financeiro →
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState
            title="Nenhuma venda ainda"
            description="As vendas confirmadas aparecem aqui com a comissão aplicada."
          />
        ) : (
          <Table caption="Vendas recentes" minWidth={900}>
            <THead
              columns={[
                "Data",
                "Venda",
                "Bruto",
                "Comissão",
                "Taxas externas",
                "Líquido",
                "Regra",
                "Status",
              ]}
            />
            <tbody>
              {recent.map((o) => {
                const st = ORDER_STATUS[o.status as OrderStatus];
                return (
                  <Tr key={o.id}>
                    <Td nowrap>{formatDateTime(o.paid_at ?? o.created_at)}</Td>
                    <Td>
                      <span className="text-ink">{o.description}</span>
                    </Td>
                    <Td nowrap>{formatBRL(o.gross_cents)}</Td>
                    <Td nowrap>− {formatBRL(o.commission_cents)}</Td>
                    <Td nowrap>− {formatBRL(o.external_fees_cents)}</Td>
                    <Td nowrap>{formatBRL(o.creator_net_cents)}</Td>
                    <Td nowrap>v{o.commission_rule_version}</Td>
                    <Td>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </section>
    </AppShell>
  );
}
