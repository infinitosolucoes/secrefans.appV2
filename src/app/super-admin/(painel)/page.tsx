import { RedisStatus } from "@/features/super-admin/RedisStatus";
import { requireStaffMfa } from "@/server/auth/session";
import { hasPermission } from "@/server/authorization/roles";
import { DomainReview } from "@/features/super-admin/DomainReview";
import { SecurityAlerts } from "@/features/super-admin/SecurityAlerts";
import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ChartNoAxesColumn,
  CreditCard,
  Flag,
  History,
  Landmark,
  Percent,
  ShieldCheck,
  Wallet,
  ArrowDownToLine,
  Banknote,
} from "lucide-react";
import { Alert, Badge, StatCard } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { createServerSupabase } from "@/server/auth/supabase";
import { formatBRL } from "@/features/content/constants";
import { formatPercent } from "@/features/commerce/constants";

export const metadata: Metadata = { title: "Visão global · Super Admin" };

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

/** Visão global (canvas "Super Admin"): indicadores do mês, regras de comissão, alertas, filas e trilha. */
export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const user = await requireStaffMfa();
  const { erro } = await searchParams;
  const supabase = await createServerSupabase();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const staleBefore = new Date(Date.now() - 3600_000).toISOString();
  const [
    { data: counts, error },
    { data: orders },
    { data: rules },
    { count: openReports },
    { count: pendingWithdrawals },
    { count: failedWithdrawals },
    { count: staleOrders },
    { data: audit },
  ] = await Promise.all([
    supabase.rpc("admin_dashboard_counts"),
    supabase
      .from("orders")
      .select("gross_cents, commission_cents, external_fees_cents, creator_net_cents, status")
      .in("status", ["paid", "refunded", "chargeback"])
      .gte("created_at", monthStart)
      .limit(20000),
    supabase
      .from("commission_rules")
      .select("id, version, rate_bps, effective_from, status")
      .order("effective_from", { ascending: false })
      .limit(5),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase
      .from("withdrawals")
      .select("id", { count: "exact", head: true })
      .in("status", ["requested", "processing"]),
    supabase
      .from("withdrawals")
      .select("id", { count: "exact", head: true })
      .eq("status", "failed"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .not("provider_ref", "is", null)
      .lt("created_at", staleBefore),
    supabase
      .from("admin_audit_logs")
      .select("id, action, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  const c = counts?.[0];
  const all = orders ?? [];
  const paid = all.filter((o) => o.status === "paid");
  const sum = (
    rows: typeof all,
    k: "gross_cents" | "commission_cents" | "external_fees_cents" | "creator_net_cents",
  ) => rows.reduce((t, o) => t + o[k], 0);
  const reversed = all.filter((o) => o.status !== "paid");
  const current = (rules ?? []).find(
    (r) => new Date(r.effective_from) <= now && r.status === "approved",
  );
  const alerts = [
    (staleOrders ?? 0) > 0 && {
      icon: AlertTriangle,
      tone: "border-warning",
      text: `Conciliação: ${staleOrders} pagamento(s) pendentes há mais de 1 hora no provedor.`,
    },
    (failedWithdrawals ?? 0) > 0 && {
      icon: Banknote,
      tone: "border-danger",
      text: `${failedWithdrawals} transferência(s) falharam. O saldo do criador foi preservado.`,
    },
  ].filter(Boolean) as Array<{ icon: typeof AlertTriangle; tone: string; text: string }>;
  const queues = [
    {
      icon: ShieldCheck,
      label: "Verificações",
      n: c?.pending_verifications ?? 0,
      href: "/super-admin/verificacoes",
    },
    { icon: Flag, label: "Denúncias", n: openReports ?? 0, href: "/super-admin/denuncias" },
    {
      icon: Banknote,
      label: "Saques em aberto",
      n: pendingWithdrawals ?? 0,
      href: "/super-admin/saques",
    },
  ];

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[34px] leading-10 font-extrabold text-ink">Visão global</h1>
          <p className="mt-1 type-body text-ink-muted">
            {MONTH_NAMES[now.getMonth()]![0]!.toUpperCase() + MONTH_NAMES[now.getMonth()]!.slice(1)}{" "}
            de {now.getFullYear()} · valores reconciliados com o ledger.
          </p>
        </div>
      </header>
      {hasPermission(user.roles, "audit.read") && <RedisStatus />}
      <SecurityAlerts />
      <DomainReview />
      {erro === "sem-permissao" && (
        <div className="mb-4">
          <Alert tone="error">Seu papel não tem permissão para aquela área.</Alert>
        </div>
      )}
      {error ? (
        <Alert tone="error" title="Não foi possível carregar os indicadores" />
      ) : (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <StatCard
            label="GMV"
            icon={ChartNoAxesColumn}
            value={formatBRL(sum(paid, "gross_cents"))}
            hint="Volume bruto transacionado"
          />
          <StatCard
            label="Receita líquida da plataforma"
            icon={Wallet}
            accent
            value={formatBRL(sum(paid, "commission_cents") - sum(paid, "external_fees_cents"))}
            hint="Comissões − ajustes"
          />
          <StatCard
            label="Comissões"
            icon={Percent}
            value={formatBRL(sum(paid, "commission_cents"))}
            hint={current ? `Regra vigente v${current.version}` : "Regra vigente"}
          />
          <StatCard
            label="Taxas de processamento"
            icon={CreditCard}
            value={formatBRL(sum(paid, "external_fees_cents"))}
            hint="Provedor parceiro"
          />
          <StatCard
            label="Repasses a criadores"
            icon={ArrowDownToLine}
            value={formatBRL(sum(paid, "creator_net_cents"))}
            hint="Líquido creditado"
          />
          <StatCard
            label="Estornos e ajustes"
            icon={History}
            value={formatBRL(sum(reversed, "gross_cents"))}
            hint={`${reversed.length} ocorrência(s)`}
          />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <section
          className="rounded-lg border border-border bg-surface-alt p-6"
          aria-labelledby="regras"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="regras" className="type-feature-title text-ink">
              Regras de comissão
            </h2>
            <Badge tone="accent">Sem retroatividade</Badge>
          </div>
          {current && (
            <div className="mb-5 flex items-center gap-5 rounded-lg border border-accent p-5">
              <span className="text-[40px] leading-10 font-black text-accent-text italic">
                {formatPercent(current.rate_bps)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="type-body-strong text-ink">Taxa padrão · v{current.version}</p>
                <p className="type-caption text-ink-muted">
                  Vigente desde {formatDateTime(current.effective_from).slice(0, 10)} · assinaturas,
                  PPV e pacotes
                </p>
              </div>
              <Badge tone="success">Vigente</Badge>
            </div>
          )}
          <ul className="divide-y divide-border type-label">
            {(rules ?? []).map((r) => {
              const future = new Date(r.effective_from) > now;
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
                  <span className="w-10 font-bold text-ink">v{r.version}</span>
                  <span className="w-12 text-ink">{formatPercent(r.rate_bps)}</span>
                  <span className="flex-1 font-normal text-ink-muted">
                    {future ? "a partir de " : "desde "}
                    {formatDateTime(r.effective_from).slice(0, 10)}
                  </span>
                  <Badge
                    tone={
                      r.id === current?.id
                        ? "success"
                        : r.status !== "approved"
                          ? "warning"
                          : future
                            ? "warning"
                            : "neutral"
                    }
                  >
                    {r.id === current?.id
                      ? "Vigente"
                      : r.status !== "approved"
                        ? "Aguardando 2ª aprovação"
                        : future
                          ? "Agendada"
                          : "Encerrada"}
                  </Badge>
                </li>
              );
            })}
          </ul>
          <Link
            href="/super-admin/comissoes"
            className="mt-4 inline-block type-label font-bold text-accent-text hover:underline"
          >
            Agendar nova versão →
          </Link>
        </section>

        <div className="flex flex-col gap-6">
          <section className="rounded-lg border border-border bg-surface-alt p-5">
            <h2 className="mb-4 flex items-center justify-between type-feature-title text-ink">
              Alertas
              <span className="grid size-7 place-items-center rounded-full bg-rosa-neon type-caption font-bold text-on-accent">
                {alerts.length}
              </span>
            </h2>
            {alerts.length === 0 ? (
              <p className="type-label font-normal text-ink-muted">Nenhum alerta no momento.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {alerts.map((a) => (
                  <li
                    key={a.text}
                    className={`flex gap-3 rounded-lg border bg-surface p-3 type-label font-normal text-ink ${a.tone}`}
                  >
                    <a.icon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                    {a.text}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-border bg-surface-alt p-5">
            <h2 className="mb-3 type-feature-title text-ink">Filas operacionais</h2>
            <ul className="divide-y divide-border">
              {queues.map(({ icon: Icon, label, n, href }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="flex items-center gap-3 py-3 type-label text-ink hover:text-accent-text"
                  >
                    <Icon className="size-4 text-accent" aria-hidden />
                    <span className="flex-1">{label}</span>
                    <span className="font-bold">{n}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-lg border border-border bg-surface-alt p-5">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="type-feature-title text-ink">Trilha de auditoria</h2>
              <Link
                href="/super-admin/auditoria"
                className="type-label text-accent-text hover:underline"
              >
                Ver tudo →
              </Link>
            </div>
            {(audit ?? []).length === 0 ? (
              <p className="type-label font-normal text-ink-muted">Sem eventos recentes.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {(audit ?? []).map((a) => (
                  <li key={a.id} className="flex gap-3 type-label font-normal text-ink">
                    <Landmark className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                    <span>
                      <span className="block">{a.action}</span>
                      <span className="type-caption text-ink-muted">
                        {formatDateTime(a.created_at)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
