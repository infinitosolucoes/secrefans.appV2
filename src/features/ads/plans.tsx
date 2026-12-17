import { billing, freeAds } from "./billing";
import { manage } from "./actions";
import { Button } from "@/components/ui";
import { money, type Rate } from "./model";
import { grid, panel, title, row, Hidden } from "./ui";
import { ads, live } from "./server";
export async function calendar() {
  const db = ads();
  const [{ data: orders }, { data: cs }] = await Promise.all([
    db
      .from("ad_orders")
      .select("campaign_id,status,expires")
      .in("status", ["pending", "paid"])
      .not("campaign_id", "is", null),
    db.from("ad_campaigns").select("id,slot,starts,days"),
  ]);
  return (cs ?? [])
    .filter((c) =>
      orders?.some(
        (o) =>
          o.campaign_id === c.id && (o.status === "paid" || Date.parse(o.expires) > Date.now()),
      ),
    )
    .map(({ slot, starts, days }) => ({ slot, starts, days }));
}
export function Buy({ rate, id }: { rate: string; id?: string }) {
  if (freeAds() && id)
    return live() ? (
      <form action={manage}>
        <Hidden op="book" id={id} />
        <input name="rate" type="hidden" value={rate} />
        <input name="method" type="hidden" value="free" />
        <Button type="submit">Reservar gratuitamente</Button>
      </form>
    ) : (
      <small>Reservas indisponíveis no momento.</small>
    );
  return billing() ? (
    <form action={manage} className={row}>
      <Hidden op="book" id={id} />
      <input name="rate" type="hidden" value={rate} />
      {!id && (
        <p className="w-full text-sm">
          Pix paga um mês sem renovação. No cartão, a assinatura se renova mensalmente até o
          cancelamento em Financeiro. O ciclo já pago permanece válido.
        </p>
      )}
      <select
        name="method"
        aria-label="Forma de pagamento"
        className="rounded-lg bg-surface p-3"
        required
        defaultValue=""
      >
        <option value="">Forma de pagamento</option>
        <option value="pix">Pix avulso</option>
        <option value="card">{id ? "Cartão" : "Assinatura mensal no cartão"}</option>
      </select>
      <Button type="submit" size="sm">
        Reservar e pagar
      </Button>
    </form>
  ) : (
    <small>Contratação paga indisponível no momento.</small>
  );
}
export function Plans({ rates, buy }: { rates: Rate[]; buy?: boolean }) {
  if (freeAds()) return null;
  return (
    <div className={grid}>
      {rates
        .filter((r) => r.products && r.enabled)
        .map((r) => (
          <section key={r.id} className={panel}>
            <h3 className={title}>{r.label}</h3>
            <strong>{money(r.prices[0]!)} / mês</strong>
            <p>
              {r.products} produtos · {r.coupons} cupons
            </p>
            <p>
              {money(r.credit)} de crédito por ciclo · {r.discount}% de desconto em campanhas
            </p>
            {buy && r.id !== "free" && <Buy rate={r.id} />}
          </section>
        ))}
    </div>
  );
}
