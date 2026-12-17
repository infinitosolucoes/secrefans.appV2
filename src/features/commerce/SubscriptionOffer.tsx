import Link from "next/link";
import { Check, Crown } from "lucide-react";
import { Avatar } from "@/components/domain/Avatar";
import { buttonClasses } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { formatBRL } from "@/features/content/constants";
import { checkoutHref, PERIOD_LABEL, percentOff } from "./constants";
import type { SubscriptionOption } from "./queries";

/**
 * Caixa de assinatura no perfil: promoção em destaque (recado do criador em balão, preço
 * riscado real e vagas restantes) e a lista de planos por período.
 */
export function SubscriptionOffer({
  creatorId,
  name,
  avatarPath,
  options,
  subscription,
  mobileAction = false,
}: {
  creatorId: string;
  name: string;
  avatarPath: string | null;
  options: SubscriptionOption[];
  subscription: { status: string; currentPeriodEnd: string } | null;
  mobileAction?: boolean;
}) {
  if (options.length === 0) return null;
  const monthly = options.find((o) => o.months === 1) ?? options[0]!;
  const promoOpt = options.find((o) => o.promo);
  const promo = promoOpt?.promo ?? null;
  const href = (months: number, usePromo: boolean) =>
    `${checkoutHref("assinatura", creatorId)}&plano=${months}:${usePromo ? 1 : 0}`;
  const per = (m: number) => (m === 1 ? "mês" : `${m} meses`);
  const actionPlan = promoOpt ?? monthly;
  const actionPrice = promo?.priceCents ?? actionPlan.regularCents;

  return (
    <section
      aria-label="Assinatura"
      className="flex flex-col gap-4 rounded-lg border border-accent bg-surface-alt p-6 shadow-glow-sm claro:border-border claro:bg-surface claro:p-4 claro:shadow-card"
    >
      <p className="type-label text-ink-muted">Assinatura</p>
      <p className="flex items-baseline gap-2 text-[40px] leading-[44px] font-extrabold text-accent-text">
        {formatBRL(monthly.regularCents)}
        <span className="type-label font-normal text-ink-muted">/{per(monthly.months)}</span>
      </p>
      {subscription && (
        <div className="flex flex-col gap-1">
          <span className="inline-flex h-9 items-center self-start rounded-pill border border-success px-4 type-label font-semibold text-success">
            {subscription.status === "active" ? "Você assina" : "Assinatura cancelada"}
          </span>
          <span className="type-caption text-ink-muted">
            {subscription.status === "active" ? "Renova em" : "Acesso até"}{" "}
            {formatDate(subscription.currentPeriodEnd)}
          </span>
        </div>
      )}

      <ul className="flex flex-col gap-3 type-label text-ink">
        {[
          "Publicações exclusivas para assinantes",
          "Mensagens diretas com a criadora",
          "Cancele quando quiser; o acesso vale até o fim do período pago",
        ].map((t) => (
          <li key={t} className="flex gap-3">
            <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            {t}
          </li>
        ))}
      </ul>

      {!subscription && promoOpt && promo && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
          {promo.message && (
            <div className="flex items-end gap-2">
              <Avatar path={avatarPath} name={name} size="sm" />
              <p className="max-w-md rounded-lg rounded-bl-none bg-accent/15 px-3 py-2 type-body text-ink">
                {promo.message}
              </p>
            </div>
          )}
          <Link href={href(promoOpt.months, true)} className={buttonClasses("primary", "lg", true)}>
            Assinar por {formatBRL(promo.priceCents)}{" "}
            <span className="type-caption font-semibold">({percentOff(promo.discountBps)})</span>
          </Link>
          <p className="flex flex-wrap justify-between gap-2 type-caption text-ink-muted">
            <span>
              Preço normal <s>{formatBRL(promoOpt.regularCents)}</s> · desconto no 1º{" "}
              {per(promoOpt.months)}
              {promoOpt.months > 1 && ` (${PERIOD_LABEL[promoOpt.months]?.toLowerCase()})`}
            </span>
            <span>
              {promo.left != null && `${promo.left} vaga(s) · `}até {formatDate(promo.endsAt)}
            </span>
          </p>
        </div>
      )}

      {!subscription && !promo && (
        <Link
          href={href(monthly.months, false)}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-pill gradient-cta text-lg font-extrabold text-on-accent shadow-glow-lg hover:brightness-110"
        >
          <Crown className="size-5" aria-hidden />
          Assinar agora
        </Link>
      )}

      {!subscription && options.length > 1 && (
        <details open className="group rounded-lg border border-border">
          <summary className="cursor-pointer list-none px-4 py-3 type-label font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
            Ver outros planos
          </summary>
          <ul className="flex flex-col gap-2 p-3 pt-0" aria-label="Planos de assinatura">
            {options.map((o) => (
              <li key={o.months}>
                <Link
                  href={href(o.months, false)}
                  className="flex items-center justify-between gap-3 rounded-pill bg-accent px-5 py-3 type-label font-semibold text-white transition hover:opacity-90 claro:min-h-11 claro:border claro:border-border-strong claro:bg-surface claro:px-3 claro:text-ink claro:hover:bg-accent-soft"
                >
                  <span>
                    {PERIOD_LABEL[o.months]}
                    {o.planDiscountBps > 0 && ` (${percentOff(o.planDiscountBps)})`}
                  </span>
                  <span>{formatBRL(o.regularCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="type-caption text-ink-muted">
        Renovação mensal automática. PPV e pacotes são vendidos à parte.
      </p>
      {mobileAction && !subscription && (
        <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-surface px-4 py-2 md:hidden">
          <Link
            href={href(actionPlan.months, Boolean(promo))}
            className={buttonClasses("primary", "md", true)}
          >
            Assinar por {formatBRL(actionPrice)}/{per(actionPlan.months)}
          </Link>
        </div>
      )}
    </section>
  );
}
