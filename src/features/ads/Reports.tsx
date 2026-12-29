import { ads } from "./server";
import { summary, today, type Metric } from "./model";
import { panel, grid, title } from "./ui";
export async function report(id: string) {
  const db = ads(),
    events: Metric[] = [];
  for (let i = 0; ; i += 1000) {
    const { data } = await db
      .from("ad_events")
      .select()
      .eq("business_id", id)
      .order("id")
      .range(i, i + 999)
      .throwOnError();
    events.push(...data!);
    if (data!.length < 1000) break;
  }
  const { data: orders } = await db
    .from("ad_orders")
    .select()
    .eq("business_id", id)
    .eq("status", "paid")
    .not("campaign_id", "is", null);
  const { data: cs } = await db.from("ad_campaigns").select().eq("business_id", id);
  const { data: items } = await db.from("shop_items").select().eq("business_id", id);
  const spent = (target?: string) =>
    orders?.reduce((s, o) => s + (!target || o.campaign_id === target ? o.amount : 0), 0) ?? 0;
  const rows = [
    {
      nome: "Todas as campanhas",
      ...summary(
        events.filter((e) => cs?.some((c) => c.id === e.target)),
        spent(),
      ),
    },
  ];
  for (const c of [...(cs ?? []), ...(items ?? [])]) {
    const list = events.filter((e) => e.target === c.id);
    rows.push({ nome: c.title, ...summary(list, spent(c.id)) });
    if ("alternate" in c && c.alternate)
      for (const variant of ["A", "B"])
        rows.push({
          nome: c.title + " · " + variant,
          ...summary(
            list.filter((e) => e.variant === variant),
            0,
          ),
          CPC: "—",
          CPM: "—",
          Investimento: "—",
        });
  }
  rows.push({
    nome: "Vitrine e catálogo",
    ...summary(
      events.filter((e) => e.target === id || items?.some((i) => i.id === e.target)),
      0,
    ),
  });
  return { events, rows };
}
export async function Reports({ id, full = false }: { id: string; full?: boolean }) {
  const { events, rows } = await report(id);
  const days = Array.from({ length: 7 }, (_, i) =>
    today(new Date(Date.now() - (6 - i) * 86400000)),
  );
  return (
    <>
      <h2 className={title}>Campanhas · acumulado</h2>
      <div className={grid}>
        {Object.entries(rows[0]!)
          .slice(1, 8)
          .map(([k, v]) => (
            <div key={k} className={panel}>
              <p className="text-sm text-ink-muted">{k}</p>
              <strong className={title}>{v}</strong>
            </div>
          ))}
      </div>
      <section className={panel}>
        <h3>Impressões de anúncios e vitrines · 7 dias</h3>
        {days.map((d) => {
          const n = events.filter(
            (e) => e.kind === "view" && today(new Date(e.created_at)) === d,
          ).length;
          return (
            <div className="flex items-center gap-3 text-sm" key={d}>
              {d.slice(5)}
              <progress className="flex-1 accent-accent" value={n} max={events.length || 1} />
              {n}
            </div>
          );
        })}
      </section>
      {full && (
        <>
          <a
            download="secretfans-ads.csv"
            href="/empresa/relatorios/csv"
            className="text-accent-text"
          >
            Exportar CSV ↓
          </a>
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead>
                <tr>
                  {Object.keys(rows[0]!).map((k) => (
                    <th className="p-3" key={k}>
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    {Object.values(r).map((v, j) => (
                      <td className="border-t border-border p-3" key={j}>
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Cliques e cópias indicam interesse. As vendas externas não são rastreadas.</p>
        </>
      )}
    </>
  );
}
