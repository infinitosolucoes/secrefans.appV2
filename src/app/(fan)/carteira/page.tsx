import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import Link from "next/link";
import { ChartNoAxesColumn, Clock, Wallet } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, EmptyState, LinkTabs, StatCard } from "@/components/ui";
import { Table, Td, THead, Tr } from "@/components/ui/Table";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { formatBRL } from "@/features/content/constants";
import {
  ORDER_KIND_LABEL,
  ORDER_STATUS,
  type OrderKind,
  type OrderStatus,
} from "@/features/commerce/constants";
import { CreatorWallet } from "@/features/commerce/CreatorWallet";

export const metadata: Metadata = { title: "Carteira" };

const FILTERS: Array<{ key: string; label: string; kind?: OrderKind }> = [
  { key: "", label: "Tudo" },
  { key: "assinaturas", label: "Assinaturas", kind: "subscription" },
  { key: "ppv", label: "PPV", kind: "ppv" },
  { key: "pacotes", label: "Pacotes", kind: "package" },
  { key: "mimos", label: "Mimos", kind: "tip" },
];

/** Carteira (canvas "Carteira"): resumo de gastos e extrato das compras. Criador vê também o saldo e os saques. */
export default async function Page({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const user = await requireUser("/carteira");
  const { tipo = "" } = await searchParams;
  const filter = FILTERS.find((f) => f.key === tipo) ?? FILTERS[0]!;
  const isCreator = user.roles.includes("creator");
  const supabase = await createServerSupabase();
  const { data: orders } = await supabase
    .from("orders")
    .select("id, kind, description, gross_cents, status, method, created_at, paid_at")
    .eq("buyer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const all = orders ?? [];
  const paid = all.filter((o) => o.status === "paid");
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const sum = (rows: typeof all) => rows.reduce((s, o) => s + o.gross_cents, 0);
  const rows = filter.kind ? all.filter((o) => o.kind === filter.kind) : all;
  const href = (k: string) => (k ? `/carteira?tipo=${k}` : "/carteira");

  return (
    <AppShell user={user} active="/carteira">
      <header className="mb-6">
        <h1 className="page-headline text-ink">Carteira</h1>
        <p className="mt-1 type-body text-ink-muted">Saldo, extrato e histórico de compras.</p>
      </header>

      {isCreator && (
        <div className="mb-8 flex max-w-3xl flex-col gap-5">
          <CreatorWallet userId={user.id} mfa={user.hasMfaFactor} />
        </div>
      )}

      <div className="mb-8 metric-grid">
        <StatCard
          label="Total confirmado"
          icon={Wallet}
          accent
          value={formatBRL(sum(paid))}
          hint={`${paid.length} compra(s) confirmada(s)`}
        />
        <StatCard
          label="Aguardando confirmação"
          icon={Clock}
          value={formatBRL(sum(all.filter((o) => o.status === "pending")))}
          hint="Aguardando confirmação do provedor"
        />
        <StatCard
          label="Gasto no mês"
          icon={ChartNoAxesColumn}
          value={formatBRL(
            sum(paid.filter((o) => new Date(o.paid_at ?? o.created_at) >= monthStart)),
          )}
          hint="Assinaturas, PPV, pacotes e mimos"
        />
      </div>

      <section
        className="rounded-lg border border-border bg-surface-alt p-5 md:p-6"
        aria-labelledby="extrato"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="extrato" className="type-feature-title text-ink">
            Extrato
          </h2>
          <LinkTabs
            items={FILTERS.map((f) => ({ href: href(f.key), label: f.label }))}
            active={href(filter.key)}
          />
        </div>
        {rows.length ? (
          <Table caption="Minhas compras" minWidth={640}>
            <THead columns={["Data", "Descrição", "Tipo", "Valor", "Status"]} />
            <tbody>
              <ProgressiveItems layout="table" columns={5} key={filter.key}>
                {rows.map((o) => {
                  const st = ORDER_STATUS[o.status as OrderStatus];
                  const reversed = o.status === "refunded" || o.status === "chargeback";
                  return (
                    <Tr key={o.id}>
                      <Td nowrap>{formatDate(o.created_at)}</Td>
                      <Td>
                        <Link href={`/pedido/${o.id}`} className="text-ink hover:underline">
                          {o.description}
                        </Link>
                      </Td>
                      <Td nowrap>{ORDER_KIND_LABEL[o.kind as OrderKind] ?? o.kind}</Td>
                      <Td nowrap>
                        {reversed ? "+" : "−"} {formatBRL(o.gross_cents)}
                      </Td>
                      <Td>
                        <Badge tone={st?.tone ?? "neutral"}>{st?.label ?? o.status}</Badge>
                      </Td>
                    </Tr>
                  );
                })}
              </ProgressiveItems>
            </tbody>
          </Table>
        ) : (
          <EmptyState
            title="Nenhuma compra ainda"
            description="Quando você assinar um criador ou comprar um conteúdo, ele aparece aqui."
          />
        )}
      </section>
    </AppShell>
  );
}
