import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Crown, Gift, LockOpen, Package } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Alert, Badge } from "@/components/ui";
import { Table, Td, THead, Tr } from "@/components/ui/Table";
import { formatDate, formatDateTime } from "@/lib/format";
import { requireRole } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { formatBRL } from "@/features/content/constants";
import { acceptCommissionAction } from "@/features/commerce/actions";
import { formatPercent } from "@/features/commerce/constants";
import { getCurrentCommissionRule } from "@/features/commerce/queries";

export const metadata: Metadata = { title: "Comissão · Studio" };

export default async function Page() {
  const user = await requireRole(["creator"], "/estudio/comissao");
  const supabase = await createServerSupabase();
  const [rule, { data: history }, { data: acceptances }] = await Promise.all([
    getCurrentCommissionRule(),
    supabase
      .from("commission_rules")
      .select("id, version, rate_bps, applies_to_tips, effective_from")
      .eq("status", "approved")
      .order("effective_from", { ascending: false }),
    supabase
      .from("creator_commission_acceptances")
      .select("rule_id, accepted_at")
      .eq("creator_id", user.id),
  ]);
  const acceptedAt = new Map((acceptances ?? []).map((a) => [a.rule_id, a.accepted_at]));
  const now = new Date();
  const example = 10000;
  const commission = rule ? Math.round((example * rule.rateBps) / 10000) : 0;

  const accepted = rule ? acceptedAt.has(rule.id) : false;
  const net = example - commission;
  return (
    <AppShell user={user} active="/estudio/comissao">
      <header className="mb-6">
        <h1 className="page-headline text-ink">Sua regra de comissão</h1>
        <p className="mt-1 type-body text-ink-muted">
          Na Secretfans você não paga mensalidade. Cobramos só uma comissão sobre cada venda.
        </p>
      </header>

      {rule ? (
        <div className="grid gap-6 @[52rem]/page:grid-cols-[minmax(0,1fr)_354px] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <section className="flex flex-wrap items-center gap-8 rounded-lg border border-accent bg-[linear-gradient(90deg,var(--surface-alt),color-mix(in_srgb,var(--rosa-neon)_16%,var(--surface-alt)))] p-8 shadow-glow-sm">
              <div className="grid size-36 shrink-0 place-items-center rounded-full border-2 border-accent text-center shadow-glow-sm">
                <span>
                  <span className="block text-[44px] leading-[44px] font-black text-ink italic">
                    {formatPercent(rule.rateBps)}
                  </span>
                  <span className="type-caption text-ink-muted">Por venda</span>
                </span>
              </div>
              <div className="min-w-0 flex-1 basis-64">
                <p className="type-label font-normal text-ink-muted">
                  Regra vigente · versão {rule.version}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-ink">
                  Comissão padrão Secretfans
                </h2>
                <p className="mt-2 type-body text-ink-muted">
                  Vigente desde {formatDate(rule.effectiveFrom)}. Mudanças de taxa valem só para
                  vendas novas, a partir da data informada. Vendas já feitas mantêm a regra
                  original.
                </p>
              </div>
            </section>

            <section className="rounded-lg border border-border bg-surface-alt p-6">
              <h2 className="mb-2 type-feature-title text-ink">Onde a comissão incide</h2>
              <ul className="divide-y divide-border">
                {(
                  [
                    [Crown, "Assinaturas de fãs", true],
                    [LockOpen, "Vendas PPV", true],
                    [Package, "Pacotes de fotos e vídeos", true],
                    [Gift, "Mimos", rule.appliesToTips],
                  ] as const
                ).map(([Icon, label, applies]) => (
                  <li key={label} className="flex items-center gap-3 py-3.5 type-body">
                    <Icon className="size-5 text-accent" aria-hidden />
                    <span className="flex-1 text-ink">{label}</span>
                    {applies ? (
                      <span className="inline-flex h-7 items-center rounded-pill bg-rosa-profundo px-3 type-caption font-bold text-on-accent">
                        Incide
                      </span>
                    ) : (
                      <span className="inline-flex h-7 items-center rounded-pill border border-warning px-3 type-caption font-bold text-warning">
                        Conforme política
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-lg border border-border bg-surface-alt p-6">
              <h2 className="mb-5 type-feature-title text-ink">
                Exemplo de uma venda de {formatBRL(example)}
              </h2>
              <div
                role="img"
                aria-label={`Você recebe ${formatBRL(net)}, comissão ${formatBRL(commission)}`}
                className="flex h-7 overflow-hidden rounded-pill bg-surface"
              >
                <span
                  style={{ width: `${(net / example) * 100}%` }}
                  className="bg-gradient-to-r from-rosa-claro to-rosa-neon"
                />
                <span
                  style={{ width: `${(commission / example) * 100}%` }}
                  className="bg-vinho-borda"
                />
              </div>
              <dl className="mt-5 metric-grid">
                <div>
                  <dt className="type-label font-normal text-ink-muted">Você recebe</dt>
                  <dd className="text-xl font-extrabold text-accent-text">{formatBRL(net)}</dd>
                </div>
                <div>
                  <dt className="type-label font-normal text-ink-muted">Comissão Secretfans</dt>
                  <dd className="text-xl font-extrabold text-ink">{formatBRL(commission)}</dd>
                </div>
                <div>
                  <dt className="type-label font-normal text-ink-muted">Taxas externas*</dt>
                  <dd className="text-xl font-extrabold text-ink">definidas pelo provedor</dd>
                </div>
              </dl>
              <p className="mt-4 type-caption text-ink-muted">
                *Taxas do provedor de pagamento variam por meio de pagamento. A comissão é calculada
                sobre o valor bruto pago pelo fã.
              </p>
            </section>

            <section className="rounded-lg border border-border bg-surface-alt p-6">
              <h2 className="mb-4 type-feature-title text-ink">Histórico de versões</h2>
              <Table caption="Versões da regra de comissão" minWidth={560}>
                <THead columns={["Versão", "Taxa", "Vigência", "Situação"]} />
                <tbody>
                  <ProgressiveItems layout="table" columns={4}>
                    {(history ?? []).map((h, i, all) => {
                      const future = new Date(h.effective_from) > now;
                      const newer = all[i - 1];
                      return (
                        <Tr key={h.id}>
                          <Td>v{h.version}</Td>
                          <Td>{formatPercent(h.rate_bps)}</Td>
                          <Td nowrap>
                            {h.id === rule.id || future
                              ? `${future ? "a partir de" : "desde"} ${formatDate(h.effective_from)}`
                              : `${formatDate(h.effective_from)} — ${newer ? formatDate(new Date(new Date(newer.effective_from).getTime() - 86400_000).toISOString()) : "hoje"}`}
                          </Td>
                          <Td>
                            <Badge
                              tone={h.id === rule.id ? "success" : future ? "warning" : "neutral"}
                            >
                              {h.id === rule.id ? "Vigente" : future ? "Agendada" : "Encerrada"}
                            </Badge>
                          </Td>
                        </Tr>
                      );
                    })}
                  </ProgressiveItems>
                </tbody>
              </Table>
            </section>
          </div>

          <aside className="flex flex-col gap-6">
            <section className="rounded-lg border border-accent bg-surface-alt p-6 shadow-glow-sm">
              <h2 className="mb-3 type-feature-title text-ink">Ciência da regra</h2>
              {accepted ? (
                <p className="flex items-start gap-2 type-label font-normal text-success">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                  Você deu ciência em {formatDateTime(acceptedAt.get(rule.id))}
                </p>
              ) : (
                <form action={acceptCommissionAction} className="group flex flex-col gap-4">
                  <input type="hidden" name="ruleId" value={rule.id} />
                  <p className="type-label font-normal text-ink-muted">
                    Para receber pagamentos, confirme que leu a regra de comissão vigente. Cada
                    venda registra a versão aplicada.
                  </p>
                  <label className="flex cursor-pointer items-start gap-3 type-label font-normal text-ink">
                    <input
                      type="checkbox"
                      required
                      className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--rosa-neon)]"
                    />
                    <span>
                      Li e concordo com esta regra de comissão v{rule.version} e os{" "}
                      <Link href="/termos" className="text-accent-text underline">
                        termos do criador
                      </Link>
                      .
                    </span>
                  </label>
                  <button
                    type="submit"
                    className="inline-flex h-12 items-center justify-center rounded-pill bg-rosa-profundo type-label font-bold text-on-accent opacity-50 shadow-glow-sm transition group-has-[:checked]:opacity-100 hover:brightness-110"
                  >
                    Confirmar ciência
                  </button>
                  <p className="type-caption text-ink-muted">
                    Necessário para começar a vender assinaturas, PPV, pacotes e receber mimos.
                  </p>
                </form>
              )}
            </section>

            <section className="rounded-lg border border-border bg-surface-alt p-6">
              <h2 className="mb-3 type-feature-title text-ink">Dúvidas frequentes</h2>
              {[
                [
                  "Existe mensalidade?",
                  "Não. Você não paga mensalidade nem taxa para criar conta: a Secretfans cobra só a comissão sobre cada venda confirmada.",
                ],
                [
                  "E se a taxa mudar?",
                  "Mudanças valem só para vendas novas, a partir da data informada. Vendas já feitas mantêm a regra aplicada na época.",
                ],
              ].map(([q, a]) => (
                <details key={q} className="group/faq py-2">
                  <summary className="cursor-pointer type-label font-bold text-ink">{q}</summary>
                  <p className="mt-2 type-label font-normal text-ink-muted">{a}</p>
                </details>
              ))}
            </section>
          </aside>
        </div>
      ) : (
        <Alert tone="warning">Nenhuma regra de comissão vigente no momento.</Alert>
      )}
    </AppShell>
  );
}
