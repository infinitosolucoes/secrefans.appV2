import { ProgressiveItems } from "@/components/ui/LoadMore";
import { ads, staff, media, rates } from "@/features/ads/server";
import { moderate } from "@/features/ads/actions";
import { canManagePayments } from "@/features/ads/billing";
import { labels, money, durations } from "@/features/ads/model";
import { Field, Hidden, Photo, panel, grid, row, title } from "@/features/ads/ui";
import { Button } from "@/components/ui";

function Decide({ op, id }: { op: string; id: string }) {
  return (
    <form className={row} action={moderate}>
      <Hidden op={op} id={id} />
      <Field name="note" label="Motivo para recusar ou suspender" required={false} />
      <select
        name="decision"
        aria-label="Decisão"
        className="rounded-lg bg-surface p-3"
        required
        defaultValue=""
      >
        <option value="">Escolher decisão</option>
        <option value="approved">Aprovar</option>
        <option value="rejected">Recusar</option>
        <option value="suspended">Suspender</option>
      </select>
      <Button type="submit">Registrar decisão</Button>
    </form>
  );
}
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  await staff();
  const db = ads();
  const [{ data: bs }, { data: cs }, { data: orders }, { data: log }, list] = await Promise.all([
    db.from("businesses").select().order("created_at", { ascending: false }),
    db.from("ad_campaigns").select().order("created_at", { ascending: false }),
    db.from("ad_orders").select().order("created_at", { ascending: false }),
    db.from("ad_log").select().order("created_at", { ascending: false }).limit(100),
    rates(),
  ]);
  const name = (id: string) => bs?.find((b) => b.id === id)?.name;
  const paid = orders?.filter((o) => o.status === "paid") ?? [];
  return (
    <div className="space-y-6 text-ink">
      <h1 className={title}>Publicidade e lojas</h1>
      {(await searchParams).erro && (
        <p role="alert">Falha na operação. Confira o motivo e os valores informados.</p>
      )}
      <div className={grid}>
        {[
          ["Empresas", bs?.length],
          ["Anúncios em análise", cs?.filter((c) => c.status === "pending").length],
          [
            "Recebido em anúncios",
            money(paid.reduce((s, o) => s + (o.campaign_id ? o.amount : 0), 0)),
          ],
          [
            "Recebido em planos",
            money(paid.reduce((s, o) => s + (o.campaign_id ? 0 : o.amount), 0)),
          ],
        ].map(([k, v]) => (
          <section key={k} className={panel}>
            {k}
            <p className={title}>{v}</p>
          </section>
        ))}
      </div>
      <h2 className={title}>Verificação empresarial</h2>
      <ProgressiveItems layout="block">
        {await Promise.all(
          (bs ?? []).map(async (b) => (
            <details key={b.id} className={panel}>
              <summary>
                {b.name} · {labels[b.status]}
              </summary>
              <p>
                {b.legal} · {b.cnpj} · {b.contact} · {b.region} · {b.category}
              </p>
              <p>
                {b.site} · {b.phone} · {b.bio}
              </p>
              <a
                className="text-accent-text"
                href={await media(b.document, true)}
                target="_blank"
                rel="noreferrer"
              >
                Comprovante privado · link válido por 2 minutos
              </a>
              <Photo src={await media(b.logo)} className="size-20 object-contain" />
              <Photo src={await media(b.cover)} />
              <Decide op="business" id={b.id} />
            </details>
          )),
        )}
      </ProgressiveItems>
      <h2 className={title}>Campanhas</h2>
      <ProgressiveItems layout="block">
        {await Promise.all(
          (cs ?? []).map(async (c) => (
            <details key={c.id} className={panel}>
              <summary>
                {name(c.business_id)} · {c.title} · {labels[c.status]}
              </summary>
              <p>
                {c.id} · {c.slot} · {c.starts} · {c.days} dias · {c.region || "Brasil"} ·{" "}
                {c.context} · {c.device}
              </p>
              <p>Variante B · {c.alternate || "—"}</p>
              <p>Destino · {c.url}</p>
              <Photo src={await media(c.image)} />
              <Decide op="campaign" id={c.id} />
            </details>
          )),
        )}
      </ProgressiveItems>
      <h2 className={title}>Preços, benefícios e espaços</h2>
      <p>
        Preços em centavos. Mudanças de preço valem para novas reservas. Desativar um espaço
        interrompe a entrega.
      </p>
      <ProgressiveItems layout="block">
        {list.map((r) => (
          <details className={panel} key={r.id}>
            <summary>
              {r.label} · {r.enabled ? "Disponível" : "Desativado"}
            </summary>
            <form className={grid} action={moderate}>
              <Hidden op="rate" id={r.id} />
              {r.prices.map((n, i) => (
                <Field
                  label={r.products ? "Mensalidade" : durations[i] + " dia(s)"}
                  type="number"
                  name={"price" + i}
                  min={r.id === "free" ? 0 : 500}
                  readOnly={r.id === "free"}
                  defaultValue={n}
                  key={i}
                />
              ))}
              <Field
                label="Vagas simultâneas"
                name="capacity"
                type="number"
                min={1}
                max={100}
                defaultValue={r.capacity}
              />
              {!!r.products && (
                <>
                  <Field label="Produtos" name="products" type="number" defaultValue={r.products} />
                  <Field label="Cupons" name="coupons" type="number" defaultValue={r.coupons} />
                  <Field label="Créditos" name="credit" type="number" defaultValue={r.credit} />
                  <Field
                    label="Desconto %"
                    name="discount"
                    type="number"
                    defaultValue={r.discount}
                  />
                </>
              )}
              <label>
                <input name="enabled" type="checkbox" defaultChecked={r.enabled} /> Disponível
              </label>
              <Button type="submit">Salvar</Button>
            </form>
          </details>
        ))}
      </ProgressiveItems>
      <h2 className={title}>Pagamentos</h2>
      <ProgressiveItems layout="block">
        {orders?.map((o) => (
          <div key={o.id} className={panel}>
            {name(o.business_id)} · {o.rate} · {money(o.amount)} ·{" "}
            {o.method === "free"
              ? "Reserva gratuita"
              : o.status === "pending"
                ? "Aguardando pagamento"
                : labels[o.status]}{" "}
            · {o.charge}
            {canManagePayments() && o.charge && ["paid", "review"].includes(o.status) && (
              <form action={moderate} className={row}>
                <Hidden op="refund" id={o.id} />
                <Field label="Justificativa" name="note" />
                <Button type="submit" variant="danger">
                  Solicitar estorno integral
                </Button>
              </form>
            )}
          </div>
        ))}
      </ProgressiveItems>
      <h2 className={title}>Denúncias e auditoria · últimas 100 ações</h2>
      <ProgressiveItems layout="block">
        {log?.map((l) => (
          <p key={l.id} className="break-all border-b border-border py-2 text-sm">
            {l.created_at} · {l.action} · {l.actor} · {l.detail}
          </p>
        ))}
      </ProgressiveItems>
    </div>
  );
}
