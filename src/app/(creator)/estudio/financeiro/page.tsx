import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownToLine, Clock, FileText, Percent, ShieldCheck, Wallet } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, buttonClasses, EmptyState, LinkTabs, PageHeader, StatCard } from "@/components/ui";
import { Table, Td, THead, Tr } from "@/components/ui/Table";
import { formatDate, formatDateTime } from "@/lib/format";
import { requireRole } from "@/server/auth/session";
import { activeProviderName } from "@/server/providers/payments";
import { formatBRL } from "@/features/content/constants";
import { ORDER_STATUS, WITHDRAWAL_STATUS } from "@/features/commerce/constants";
import { getPayoutAccount, getPayoutSummary, getWithdrawals } from "@/features/commerce/queries";
import { currentMonth, getStatement, summarize } from "@/features/commerce/statement";

export const metadata: Metadata = { title: "Financeiro · Studio" };

const FILTERS = [
  { key: "tudo", label: "Tudo" },
  { key: "vendas", label: "Vendas" },
  { key: "transferencias", label: "Transferências" },
  { key: "estornos", label: "Estornos" },
] as const;

const ACCOUNT_STATUS = {
  approved: { label: "Ativa", tone: "success" },
  pending: { label: "Em análise", tone: "warning" },
  rejected: { label: "Recusada", tone: "danger" },
} as const;

/** Financeiro do Studio (canvas "Financeiro"): saldos, extrato reconciliado, conta de recebimento e transferências. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filtro?: string }>;
}) {
  const user = await requireRole(["creator"], "/estudio/financeiro");
  const { filtro } = await searchParams;
  const active = FILTERS.find((f) => f.key === filtro)?.key ?? "tudo";
  const month = currentMonth();
  const provider = activeProviderName();
  const [summary, rows, withdrawals, account] = await Promise.all([
    getPayoutSummary(),
    getStatement(user.id, month),
    getWithdrawals(user.id, 10),
    getPayoutAccount(user.id, "asaas"),
  ]);
  const s = summarize(rows);
  const monthStart = month + "-01";
  const transferred = withdrawals
    .filter((w) => w.status === "paid" && (w.paid_at ?? "") >= monthStart)
    .reduce((t, w) => t + w.amount_cents, 0);
  const transferredCount = withdrawals.filter(
    (w) => w.status === "paid" && (w.paid_at ?? "") >= monthStart,
  ).length;

  const visible = rows.filter((r) =>
    active === "estornos" ? r.status !== "paid" : active === "transferencias" ? false : true,
  );
  const href = (k: string) =>
    k === "tudo" ? "/estudio/financeiro" : `/estudio/financeiro?filtro=${k}`;

  return (
    <AppShell user={user} active="/estudio/financeiro">
      <PageHeader
        title="Financeiro"
        description="Saldo, repasses e extrato reconciliado."
        actions={
          <div className="flex flex-wrap gap-3">
            <Link href="/carteira" className={buttonClasses("primary", "md")}>
              <ArrowDownToLine className="size-4" aria-hidden />
              Solicitar transferência
            </Link>
            <a
              href={`/estudio/extrato/csv?mes=${month}`}
              download
              className={buttonClasses("secondary", "md")}
            >
              <FileText className="size-4" aria-hidden />
              Exportar extrato
            </a>
          </div>
        }
      />

      <div className="mb-8 metric-grid">
        <StatCard
          label="Saldo disponível"
          icon={Wallet}
          accent
          value={formatBRL(summary.available)}
          hint="Liberado para transferência"
        />
        <StatCard
          label="Saldo pendente"
          icon={Clock}
          value={formatBRL(summary.held)}
          hint="Aguardando prazo do provedor"
        />
        <StatCard
          label="Transferido no mês"
          icon={ArrowDownToLine}
          value={formatBRL(transferred)}
          hint={`${transferredCount} transferência(s) concluída(s)`}
        />
        <StatCard
          label="Comissão no mês"
          icon={Percent}
          value={formatBRL(s.commission)}
          hint={rows[0] ? `Regra v${rows[0].ruleVersion}` : "Regra vigente"}
        />
      </div>

      <div className="grid gap-6 @[56rem]/page:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 rounded-lg border border-border bg-surface-alt p-5 md:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="type-feature-title text-ink">Extrato</h2>
            <LinkTabs
              items={FILTERS.map((f) => ({ href: href(f.key), label: f.label }))}
              active={href(active)}
            />
          </div>
          {active === "transferencias" ? (
            withdrawals.length === 0 ? (
              <EmptyState title="Nenhuma transferência ainda" />
            ) : (
              <Table caption="Transferências" minWidth={520}>
                <THead columns={["Data", "Valor", "Status"]} />
                <tbody>
                  <ProgressiveItems layout="table" columns={3}>
                    {withdrawals.map((w) => (
                      <Tr key={w.id}>
                        <Td nowrap>{formatDateTime(w.paid_at ?? w.requested_at)}</Td>
                        <Td>{formatBRL(w.amount_cents)}</Td>
                        <Td>
                          <Badge tone={WITHDRAWAL_STATUS[w.status]?.tone ?? "neutral"}>
                            {WITHDRAWAL_STATUS[w.status]?.label ?? w.status}
                          </Badge>
                        </Td>
                      </Tr>
                    ))}
                  </ProgressiveItems>
                </tbody>
              </Table>
            )
          ) : visible.length === 0 ? (
            <EmptyState
              title="Nenhum lançamento neste mês"
              description="As vendas pagas aparecem aqui."
            />
          ) : (
            <Table caption="Extrato do mês" minWidth={860}>
              <THead
                columns={[
                  "Data",
                  "Venda",
                  "Bruto",
                  "Comissão",
                  "Taxas externas",
                  "Líquido",
                  "Status",
                ]}
              />
              <tbody>
                <ProgressiveItems layout="table" columns={7} key={active}>
                  {visible.map((r) => (
                    <Tr key={r.id}>
                      <Td nowrap>{formatDateTime(r.date)}</Td>
                      <Td>
                        <span className="block max-w-60 truncate" title={r.description}>
                          {r.description}
                        </span>
                      </Td>
                      <Td nowrap>{formatBRL(r.grossCents)}</Td>
                      <Td nowrap>− {formatBRL(r.commissionCents)}</Td>
                      <Td nowrap>− {formatBRL(r.feeCents)}</Td>
                      <Td nowrap>
                        <strong className="text-ink">{formatBRL(r.netCents)}</strong>
                      </Td>
                      <Td>
                        <Badge tone={ORDER_STATUS[r.status].tone}>{r.statusLabel}</Badge>
                      </Td>
                    </Tr>
                  ))}
                </ProgressiveItems>
              </tbody>
            </Table>
          )}
          <p className="mt-4 type-caption text-ink-muted">
            Outros meses e detalhes:{" "}
            <Link href="/estudio/extrato" className="text-accent-text underline">
              extrato completo
            </Link>
            {" · "}
            <Link href="/estudio/vendas" className="text-accent-text underline">
              vendas e planos
            </Link>
            .
          </p>
        </section>

        <div className="flex flex-col gap-6">
          <section className="rounded-lg border border-border bg-surface-alt p-5">
            <h2 className="mb-4 type-feature-title text-ink">Conta de recebimento</h2>
            {account ? (
              <>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 size-6 shrink-0 text-accent" aria-hidden />
                  <div>
                    <p className="type-label font-bold text-ink">Conta financeira verificada</p>
                    <p className="type-caption text-ink-muted">
                      Provedor parceiro · documento final {account.document_last4}
                    </p>
                  </div>
                </div>
                <Badge
                  tone={
                    ACCOUNT_STATUS[account.status as keyof typeof ACCOUNT_STATUS]?.tone ?? "neutral"
                  }
                  className="mt-4"
                >
                  {ACCOUNT_STATUS[account.status as keyof typeof ACCOUNT_STATUS]?.label ??
                    account.status}
                </Badge>
              </>
            ) : (
              <p className="type-body text-ink-muted">
                {provider === "asaas"
                  ? "Cadastre sua conta para receber cada venda direto, por split."
                  : "Os recebimentos reais serão ativados quando o provedor de pagamentos estiver ligado."}
              </p>
            )}
            <Link
              href="/estudio/recebimentos"
              className={`${buttonClasses("secondary", "sm", true)} mt-4`}
            >
              Gerenciar conta
            </Link>
          </section>

          <section className="rounded-lg border border-border bg-surface-alt p-5">
            <h2 className="mb-4 type-feature-title text-ink">Transferências</h2>
            {withdrawals.length === 0 ? (
              <p className="type-body text-ink-muted">Nenhuma transferência solicitada ainda.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {withdrawals.slice(0, 4).map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3">
                    <div>
                      <p className="type-label font-bold text-ink">{formatBRL(w.amount_cents)}</p>
                      <p className="type-caption text-ink-muted">
                        {formatDate(w.paid_at ?? w.requested_at)}
                      </p>
                    </div>
                    <Badge tone={WITHDRAWAL_STATUS[w.status]?.tone ?? "neutral"}>
                      {WITHDRAWAL_STATUS[w.status]?.label ?? w.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
