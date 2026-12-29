"use client";

import { useActionState, useMemo, useState } from "react";
import { CreditCard, Lock, Zap } from "lucide-react";
import { Alert, Button, Checkbox, Input, Label } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatBRL } from "@/features/content/constants";
import { startCheckoutAction } from "./actions";
import { TIP_OPTIONS, type CheckoutSlug } from "./constants";

export interface PlanChoice {
  /** "meses:promo" (ex.: "3:0", "1:1"). */
  value: string;
  label: string;
  priceCents: number;
  note: string;
  badge?: string;
}

/** Dados do resumo do pedido (coluna da direita). */
export interface CheckoutSummary {
  title: string;
  detail: string;
  creatorName: string;
  /** "Preço do pacote", "Desbloqueio PPV"... */
  priceLabel: string;
  subscription: boolean;
}

export function CheckoutForm({
  slug,
  id,
  priceCents,
  needsCpf = false,
  plans,
  defaultPlan,
  summary,
  notice,
}: {
  summary: CheckoutSummary;
  /** Aviso sob a forma de pagamento (política de compras, ambiente de testes). */
  notice?: React.ReactNode;
  slug: CheckoutSlug;
  id: string;
  priceCents: number | null;
  needsCpf?: boolean;
  plans?: PlanChoice[];
  defaultPlan?: string;
}) {
  const [state, action, pending] = useActionState(startCheckoutAction, null);
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);
  const [method, setMethod] = useState<"pix" | "card">("pix");
  const [tip, setTip] = useState<string>(String(TIP_OPTIONS[1]));
  const [plan, setPlan] = useState<string>(
    defaultPlan && plans?.some((p) => p.value === defaultPlan)
      ? defaultPlan
      : (plans?.[0]?.value ?? ""),
  );
  const isTip = slug === "mimo" || slug === "gorjeta";
  const chosen = plans?.find((p) => p.value === plan);
  const total = isTip ? (tip === "outro" ? null : Number(tip)) : (chosen?.priceCents ?? priceCents);

  const methodCard = (value: "pix" | "card", title: string, hint: string, Icon: typeof Zap) => (
    <label
      className={cn(
        "flex min-h-16 cursor-pointer items-center gap-3 rounded-md border bg-surface px-4 py-3 transition",
        method === value ? "border-accent shadow-glow-sm" : "border-border hover:border-ink-muted",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus",
      )}
    >
      <input
        type="radio"
        name="method"
        value={value}
        checked={method === value}
        onChange={() => setMethod(value)}
        className="sr-only"
      />
      <Icon className="size-5 shrink-0 text-accent" aria-hidden />
      <span className="flex-1">
        <span className="block type-label font-semibold text-ink">{title}</span>
        <span className="block type-caption text-ink-muted">{hint}</span>
      </span>
    </label>
  );

  const priceText = total ? formatBRL(total) : "escolha ao lado";
  return (
    <form action={action} className="grid gap-6 @[52rem]/page:grid-cols-[minmax(0,1fr)_354px] lg:items-start">
      <input type="hidden" name="tipo" value={slug} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

      <div className="flex min-w-0 flex-col gap-5">
        {state && !state.ok && <Alert tone="error">{state.message}</Alert>}

        {plans && plans.length > 0 && (
          <fieldset className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface-alt p-6">
            <legend className="sr-only">Plano</legend>
            <h2 className="mb-1 type-feature-title text-ink" aria-hidden>
              Plano
            </h2>
            {plans.map((p) => (
              <label
                key={p.value}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-3 rounded-md border bg-surface px-4 py-3 transition",
                  plan === p.value
                    ? "border-accent shadow-glow-sm"
                    : "border-border hover:border-ink-muted",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus",
                )}
              >
                <input
                  type="radio"
                  name="plano"
                  value={p.value}
                  checked={plan === p.value}
                  onChange={() => setPlan(p.value)}
                  className="sr-only"
                />
                <span className="flex-1">
                  <span className="flex flex-wrap items-center gap-2 type-label font-semibold text-ink">
                    {p.label}
                    {p.badge && (
                      <span className="rounded-pill bg-accent px-2 py-0.5 type-caption font-semibold text-white">
                        {p.badge}
                      </span>
                    )}
                  </span>
                  <span className="block type-caption text-ink-muted">{p.note}</span>
                </span>
                <span className="type-label font-bold text-ink">{formatBRL(p.priceCents)}</span>
              </label>
            ))}
          </fieldset>
        )}

        {isTip && (
          <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-surface-alt p-6">
            <legend className="sr-only">Valor do mimo</legend>
            <h2 className="type-feature-title text-ink" aria-hidden>
              Valor do mimo
            </h2>
            <div className="flex flex-wrap gap-2">
              {[...TIP_OPTIONS.map(String), "outro"].map((v) => (
                <label
                  key={v}
                  className={cn(
                    "inline-flex h-11 cursor-pointer items-center rounded-pill border px-4 type-label",
                    tip === v ? "border-accent text-accent-text" : "border-border text-ink-muted",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus",
                  )}
                >
                  <input
                    type="radio"
                    name="amount"
                    value={v}
                    checked={tip === v}
                    onChange={() => setTip(v)}
                    className="sr-only"
                  />
                  {v === "outro" ? "Outro valor" : formatBRL(Number(v))}
                </label>
              ))}
            </div>
            {tip === "outro" && (
              <div className="max-w-xs">
                <Label htmlFor="customAmount" hint="R$ 5 a R$ 1.000">
                  Valor (R$)
                </Label>
                <Input
                  id="customAmount"
                  name="customAmount"
                  inputMode="decimal"
                  placeholder="15,00"
                />
              </div>
            )}
          </fieldset>
        )}

        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-surface-alt p-6">
          <legend className="sr-only">Forma de pagamento</legend>
          <h2 className="mb-1 type-feature-title text-ink" aria-hidden>
            Forma de pagamento
          </h2>
          {methodCard("pix", "Pix", "Aprovação após confirmação do provedor", Zap)}
          {methodCard("card", "Cartão de crédito", "Sujeito à análise antifraude", CreditCard)}
          <p className="mt-1 type-label font-normal text-ink-muted">
            {method === "pix"
              ? "Ao confirmar, geramos o QR Code e o código copia-e-cola. O acesso é liberado assim que o pagamento for confirmado."
              : "Os dados do cartão são digitados no formulário seguro do provedor de pagamentos e não ficam armazenados na Secretfans."}
          </p>
        </fieldset>

        {needsCpf && (
          <div className="max-w-xs">
            <Label htmlFor="cpf" hint="exigido pelo provedor de pagamentos">
              CPF
            </Label>
            <Input
              id="cpf"
              name="cpf"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              maxLength={14}
              required
            />
            <p className="mt-1 type-caption text-ink-muted">
              Enviado só ao provedor; a Secretfans guarda apenas os 4 últimos dígitos.
            </p>
          </div>
        )}
        {notice}
      </div>

      <aside className="flex flex-col gap-4 rounded-lg border border-accent bg-surface-alt p-6 shadow-glow-sm claro:border-border claro:bg-surface claro:shadow-card">
        <p className="type-label text-ink-muted">Resumo do pedido</p>
        <div className="flex gap-4">
          <span className="grid size-[100px] shrink-0 place-items-center rounded-md border border-border bg-[radial-gradient(70%_70%_at_50%_40%,color-mix(in_srgb,var(--rosa-neon)_24%,var(--surface)),var(--surface)_88%)] claro:bg-surface-sunken claro:bg-none">
            <Lock className="size-6 text-accent" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="type-body-strong text-ink">{summary.title}</h2>
            <p className="mt-1 type-label font-normal text-ink-muted">
              {summary.detail} · por {summary.creatorName}
            </p>
          </div>
        </div>
        <hr className="border-border" />
        <dl className="flex flex-col gap-3 type-label">
          <div className="flex justify-between gap-4">
            <dt className="font-normal text-ink-muted">{summary.priceLabel}</dt>
            <dd className="text-ink">{priceText}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-normal text-ink-muted">Taxas</dt>
            <dd className="text-ink">Incluídas</dd>
          </div>
        </dl>
        <hr className="border-border" />
        <div className="flex items-baseline justify-between gap-4">
          <span className="type-body-strong text-ink">Total</span>
          <span className="text-xl font-extrabold text-accent-text">{priceText}</span>
        </div>
        <Checkbox name="accept" required>
          Li e aceito a política de compras e reembolso.
        </Checkbox>
        <Button type="submit" size="lg" loading={pending} fullWidth>
          {total ? `Pagar ${formatBRL(total)}` : "Continuar para o pagamento"}
        </Button>
        <p className="flex gap-2 type-caption text-ink-muted">
          <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
          Preço congelado neste pedido.
          {summary.subscription &&
            " A assinatura renova no fim de cada período pelo preço normal; cancele quando quiser."}
        </p>
      </aside>
    </form>
  );
}
