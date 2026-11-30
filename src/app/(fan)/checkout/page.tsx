import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Alert, buttonClasses } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { formatBRL, UUID_RE } from "@/features/content/constants";
import { CheckoutForm } from "@/features/commerce/CheckoutForm";
import { CHECKOUT_KINDS, type CheckoutSlug } from "@/features/commerce/constants";
import {
  getCheckoutItem,
  getSubscriptionOptions,
  hasPaymentCustomer,
  type SubscriptionOption,
} from "@/features/commerce/queries";
import type { PlanChoice } from "@/features/commerce/CheckoutForm";
import { PERIOD_LABEL, percentOff } from "@/features/commerce/constants";
import { serverEnv } from "@/lib/env.server";
import { activeProviderName } from "@/server/providers/payments";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; id?: string; plano?: string }>;
}) {
  const { tipo = "", id = "", plano } = await searchParams;
  const user = await requireUser(
    `/checkout?tipo=${encodeURIComponent(tipo)}&id=${encodeURIComponent(id)}`,
  );
  if (!(tipo in CHECKOUT_KINDS) || !UUID_RE.test(id)) notFound();
  const slug = tipo as CheckoutSlug;
  const item = await getCheckoutItem(slug, id, user.id);
  if (!item) notFound();
  const provider = activeProviderName();
  const needsCpf = provider === "asaas" && !(await hasPaymentCustomer(user.id, provider));
  const plans =
    item.kind === "subscription" ? planChoices(await getSubscriptionOptions(id)) : undefined;

  const notice = (
    <>
      <p className="flex gap-3 rounded-lg border border-warning bg-surface-alt px-5 py-4 type-label font-normal text-ink">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
        <span>
          Acesso, reembolso e estorno seguem a{" "}
          <Link href="/termos" className="text-accent-text underline">
            política de compras
          </Link>
          . Em caso de estorno ou chargeback, o acesso ao conteúdo é revisto.
        </span>
      </p>
      {provider === "simulado" ? (
        <p className="flex gap-2 rounded-md border border-warning bg-surface-alt p-4 type-caption text-ink-muted">
          <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
          Ambiente de testes: os pagamentos desta etapa são simulados. Nenhum valor real é cobrado.
        </p>
      ) : (
        serverEnv().ASAAS_ENV === "sandbox" && (
          <p className="flex gap-2 rounded-md border border-warning bg-surface-alt p-4 type-caption text-ink-muted">
            <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
            Ambiente de homologação: cobranças no sandbox do Asaas. Nenhum valor real é cobrado.
          </p>
        )
      )}
    </>
  );

  return (
    <AppShell user={user}>
      <div className="mx-auto max-w-[1076px]">
        <Link
          href={`/${item.creatorHandle}`}
          className="type-label font-semibold text-accent-text hover:underline"
        >
          ← Voltar
        </Link>
        <header className="mt-6 mb-6">
          <h1 className="text-[34px] leading-10 font-extrabold text-ink">Finalizar compra</h1>
          <p className="mt-1 type-body text-ink-muted">
            Pagamento processado com segurança pelo provedor parceiro.
          </p>
        </header>
        {item.blocked ? (
          <div className="flex flex-col gap-4">
            <Alert tone="info" title="Compra indisponível">
              {item.blocked}{" "}
              <Link href="/biblioteca" className="text-accent-text underline">
                Ver minha biblioteca
              </Link>
            </Alert>
            <Link
              href={`/${item.creatorHandle}`}
              className={`${buttonClasses("outline", "sm")} self-start`}
            >
              Voltar ao perfil de {item.creatorName}
            </Link>
          </div>
        ) : (
          <CheckoutForm
            slug={slug}
            id={id}
            priceCents={item.priceCents}
            needsCpf={needsCpf}
            plans={plans}
            defaultPlan={plano}
            notice={notice}
            summary={{
              title: item.title,
              detail: item.detail,
              creatorName: item.creatorName,
              priceLabel: PRICE_LABEL[item.kind] ?? "Valor",
              subscription: item.kind === "subscription",
            }}
          />
        )}
      </div>
    </AppShell>
  );
}

const PRICE_LABEL: Record<string, string> = {
  package: "Preço do pacote",
  ppv: "Desbloqueio PPV",
  subscription: "Assinatura",
  tip: "Mimo",
  message: "Mensagem paga",
};

/** Opções do seletor: cada plano e, se houver, a versão com promoção (só no 1º período). */
function planChoices(options: SubscriptionOption[]): PlanChoice[] {
  const per = (m: number) => (m === 1 ? "mês" : `${m} meses`);
  return options.flatMap((o) => {
    const regular: PlanChoice = {
      value: `${o.months}:0`,
      label: PERIOD_LABEL[o.months] ?? `${o.months} meses`,
      priceCents: o.regularCents,
      note:
        o.months === 1
          ? "Renova todo mês"
          : `Equivale a ${formatBRL(Math.round(o.regularCents / o.months))}/mês · renova a cada ${per(o.months)}`,
      badge: o.planDiscountBps > 0 ? percentOff(o.planDiscountBps) : undefined,
    };
    if (!o.promo) return [regular];
    const promo: PlanChoice = {
      value: `${o.months}:1`,
      label: `${PERIOD_LABEL[o.months] ?? `${o.months} meses`} em promoção`,
      priceCents: o.promo.priceCents,
      note: `1º ${per(o.months)} por ${formatBRL(o.promo.priceCents)}; depois ${formatBRL(o.regularCents)}${
        o.promo.left != null ? ` · ${o.promo.left} vaga(s)` : ""
      }`,
      badge: percentOff(o.promo.discountBps),
    };
    return [promo, regular];
  });
}
