import { ProgressiveItems } from "@/components/ui/LoadMore";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Button, buttonClasses } from "@/components/ui";
import { owner, ads, rates, media } from "@/features/ads/server";
import { Profile, ItemForm } from "@/features/ads/BusinessForms";
import { CampaignForm } from "@/features/ads/CampaignForm";
import { freeAds } from "@/features/ads/billing";
import { Plans, Buy, calendar } from "@/features/ads/plans";
import { Reports } from "@/features/ads/Reports";
import { manage, respond } from "@/features/ads/actions";
import { money, labels, end, today } from "@/features/ads/model";
import { panel, row, title, Hidden, Field, grid, Photo } from "@/features/ads/ui";
const links: Record<string, string> = {
  "": "Visão geral",
  perfil: "Minha empresa",
  produtos: "Produtos e cupons",
  campanhas: "Campanhas",
  "campanhas/nova": "Criar anúncio",
  planos: "Planos",
  financeiro: "Financeiro",
  relatorios: "Relatórios",
  parcerias: "Parcerias",
  notificacoes: "Notificações",
};
type Props = {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ erro?: string; ok?: string; produto?: string; origem?: string }>;
};
export default async function Company({ params, searchParams }: Props) {
  const free = freeAds();
  const page = (await params).section?.join("/") ?? "",
    { erro, ok, produto, origem } = await searchParams;
  if (!Object.hasOwn(links, page)) notFound();
  const { user, b } = await owner(),
    db = ads();
  async function content() {
    if (page === "parcerias") {
      const { data: incoming } = await db.from("ad_partnerships").select().eq("creator", user.id);
      const { data: out } = b
        ? await db.from("ad_partnerships").select().eq("business_id", b.id)
        : { data: [] };
      return (
        <>
          {b?.status === "approved" && (
            <form action={manage} className={panel}>
              <Hidden op="partner" />
              <Field name="handle" label="@ do criador" />
              <Field name="proposal" label="Proposta, prazo e orçamento" />
              <Button type="submit">Enviar proposta</Button>
            </form>
          )}
          <p>
            Aceitar uma proposta permite iniciar a negociação. Nenhum conteúdo é publicado
            automaticamente.
          </p>
          {await Promise.all(
            (incoming ?? []).map(async (p) => (
              <form action={respond} key={p.id} className={panel}>
                <Hidden op="respond" id={p.id} />
                <strong>
                  {
                    (await db.from("businesses").select("name").eq("id", p.business_id).single())
                      .data?.name
                  }
                </strong>
                <p>{p.proposal}</p>
                {p.status === "pending" ? (
                  <div className={row}>
                    <label>
                      <input required type="radio" name="decision" value="accepted" /> Aceitar
                    </label>
                    <label>
                      <input required type="radio" name="decision" value="declined" /> Recusar
                    </label>
                    <Button type="submit">Responder</Button>
                  </div>
                ) : (
                  labels[p.status]
                )}
              </form>
            )),
          )}
          {out?.map((p) => (
            <p className={panel} key={p.id}>
              {p.proposal} · {labels[p.status]}
            </p>
          ))}
        </>
      );
    }
    if (!b || page === "perfil") return <Profile b={b} />;
    if (page === "relatorios") return <Reports full id={b.id} />;
    const list = await rates();
    const { data: plan } = await db.rpc("ad_plan", { bid: b.id });
    if (page === "planos" && free)
      return (
        <p>
          Sua vitrine comporta {plan?.products} produtos e {plan?.coupons} cupons.
        </p>
      );
    if (page === "planos")
      return (
        <>
          <p>
            Plano atual · {plan?.label}. Cartão com renovação mensal, Pix por um ciclo. Créditos sem
            saque, válidos no ciclo e usados automaticamente.
          </p>
          <Plans rates={list} buy={b.status === "approved"} />
        </>
      );
    if (page === "produtos") {
      const { data: items } = await db
        .from("shop_items")
        .select()
        .eq("business_id", b.id)
        .eq("active", true);
      return (
        <>
          <p>
            Limite do plano · {plan?.products} produtos e {plan?.coupons} cupons. Arquive ofertas
            vencidas para liberar espaço.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <ItemForm coupon={false} />
            <ItemForm coupon />
          </div>
          <div className={grid}>
            <ProgressiveItems layout="block">
              {items?.map((i) => (
                <section key={i.id} className={panel}>
                  <h3>{i.title}</h3>
                  <p>{i.code || money(i.price)}</p>
                  <Link
                    className="text-accent-text"
                    href={"/empresa/campanhas/nova?produto=" + i.id}
                  >
                    Impulsionar →
                  </Link>
                  <form action={manage}>
                    <Hidden op="archive" id={i.id} />
                    <Button type="submit" variant="secondary">
                      Arquivar
                    </Button>
                  </form>
                </section>
              ))}
            </ProgressiveItems>
          </div>
        </>
      );
    }
    if (page === "campanhas/nova") {
      const item = produto
        ? (await db.from("shop_items").select().eq("business_id", b.id).eq("id", produto).single())
            .data
        : null;
      const copy = origem
        ? (await db.from("ad_campaigns").select().eq("business_id", b.id).eq("id", origem).single())
            .data
        : null;
      return (
        <CampaignForm
          free={free}
          rates={list}
          bookings={await calendar()}
          discount={plan?.discount}
          initial={
            item
              ? { title: item.title, url: item.url, slot: item.kind }
              : copy
                ? { title: copy.title, url: copy.url, slot: copy.slot }
                : undefined
          }
        />
      );
    }
    const { data: orders } = await db
      .from("ad_orders")
      .select()
      .eq("business_id", b.id)
      .order("created_at", { ascending: false });
    const history = orders?.filter((o) => o.method !== "free");
    if (page === "financeiro")
      return (
        <>
          <p>
            Histórico comercial · {plan?.label}.
            {!free && " O cancelamento da recorrência mantém o ciclo já pago."}
          </p>
          {!history?.length && <p>Nenhuma cobrança registrada.</p>}
          {history?.map((o) => {
            const expired = Date.parse(o.expires) <= Date.now();
            return (
              <section key={o.id} className={panel}>
                <strong>
                  {list.find((r) => r.id === o.rate)?.label} · {money(o.amount)} ·{" "}
                  {o.status === "pending"
                    ? expired
                      ? "Reserva vencida"
                      : "Aguardando pagamento"
                    : labels[o.status]}
                </strong>
                <p>
                  {new Date(o.created_at).toLocaleDateString("pt-BR")} · Créditos utilizados{" "}
                  {money(o.credit)}{" "}
                  {o.valid_until && " · Vigência até " + today(new Date(o.valid_until))}
                </p>
                {!free && o.status === "pending" && !expired && (
                  <>
                    {o.pix && <Field readOnly label="Pix copia e cola" value={o.pix} />}
                    {o.invoice && (
                      <a
                        className="text-accent-text"
                        href={o.invoice}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Abrir checkout seguro
                      </a>
                    )}
                  </>
                )}
                {o.subscription && !o.canceled && (
                  <form action={manage}>
                    <Hidden op="cancel" id={o.id} />
                    <Button type="submit" variant="outline">
                      Cancelar recorrência
                    </Button>
                  </form>
                )}
              </section>
            );
          })}
        </>
      );
    const { data: cs } = await db
      .from("ad_campaigns")
      .select()
      .eq("business_id", b.id)
      .order("created_at", { ascending: false });
    if (page === "notificacoes")
      return (
        <section className={panel}>
          <h2 className={title}>Atualizações da empresa</h2>
          <p>
            Verificação · {labels[b.status]} {b.note}
          </p>
          <ProgressiveItems layout="block">
            {cs?.map((c) => (
              <p key={c.id}>
                {c.title} · {labels[c.status]} {c.note} · Último dia {end(c.starts, c.days - 1)}
              </p>
            ))}
          </ProgressiveItems>
          <ProgressiveItems layout="block">
            {history?.map((o) => (
              <p key={o.id}>
                {today(new Date(o.created_at))} · {o.rate} · {money(o.amount)} ·{" "}
                {o.status === "pending"
                  ? Date.parse(o.expires) > Date.now()
                    ? "Aguardando pagamento"
                    : "Reserva expirada"
                  : labels[o.status]}
              </p>
            ))}
          </ProgressiveItems>
          <Link className="text-accent-text" href="/notificacoes">
            Central de notificações →
          </Link>
        </section>
      );
    if (page === "campanhas")
      return (
        <>
          <Link href="/empresa/campanhas/nova" className={buttonClasses("primary", "md")}>
            Criar campanha
          </Link>
          {!cs?.length && <p>Você ainda não enviou anúncios.</p>}
          {cs?.map((c) => {
            const paid = orders?.some((o) => o.campaign_id === c.id && o.status === "paid");
            const pending = orders?.some(
              (o) =>
                o.campaign_id === c.id &&
                o.status === "pending" &&
                Date.parse(o.expires) > Date.now(),
            );
            const finished = end(c.starts, c.days) <= today();
            return (
              <section key={c.id} className={panel}>
                <h2 className={title}>{c.title}</h2>
                <p>
                  {list.find((r) => r.id === c.slot)?.label} · {c.starts} · {c.days} dias
                </p>
                <p>
                  {finished
                    ? "Encerrada"
                    : paid && c.status === "approved"
                      ? c.starts > today()
                        ? "Agendada"
                        : "Em veiculação"
                      : labels[c.status]}{" "}
                  {c.note}
                </p>
                {!free && pending && <Link href="/empresa/financeiro">Concluir pagamento</Link>}
                {b.status === "approved" &&
                  !pending &&
                  !paid &&
                  c.status === "approved" &&
                  c.starts >= today() && (
                    <>
                      {!free && (
                        <p>
                          Preço de tabela ·{" "}
                          {money(
                            list.find((r) => r.id === c.slot)!.prices[
                              [1, 3, 7, 30].indexOf(c.days)
                            ]!,
                          )}
                          . Desconto de {plan?.discount}% e créditos disponíveis aplicados na
                          reserva.
                        </p>
                      )}
                      <Buy rate={c.slot} id={c.id} />
                    </>
                  )}
                <div className={row}>
                  {paid && !finished && ["approved", "paused"].includes(c.status) && (
                    <form action={manage}>
                      <Hidden op={c.status === "approved" ? "pause" : "resume"} id={c.id} />
                      <Button type="submit" variant="secondary">
                        {c.status === "approved" ? "Pausar" : "Retomar"}
                      </Button>
                    </form>
                  )}
                  <Link
                    className="text-accent-text"
                    href={"/empresa/campanhas/nova?origem=" + c.id}
                  >
                    Duplicar ou renovar
                  </Link>
                </div>
              </section>
            );
          })}
        </>
      );
    return (
      <>
        <Link className={buttonClasses("primary", "md")} href="/empresa/campanhas/nova">
          Criar anúncio
        </Link>
        <Reports id={b.id} />
      </>
    );
  }
  return (
    <AppShell user={user} active="/empresa">
      <div className="space-y-6 text-ink">
        <header className={row}>
          <Photo src={await media(b?.logo || "")} className="size-14 rounded-full object-cover" />
          <div>
            <strong className="text-accent-text">SecretFans Ads</strong>
            <h1 className="text-3xl font-extrabold">{b?.name || "Área empresarial"}</h1>
          </div>
        </header>
        <nav className={row}>
          {Object.entries(links)
            .filter(([k]) => !free || k !== "planos")
            .filter(([k]) => b || ["perfil", "parcerias"].includes(k))
            .map(([k, v]) => (
              <Link
                key={k}
                className={buttonClasses(page === k ? "primary" : "secondary", "sm")}
                href={k ? "/empresa/" + k : "/empresa"}
              >
                {v}
              </Link>
            ))}
          <Link href="/mensagens/suporte">Suporte</Link>
          <Link href="/inicio">Voltar ao feed</Link>
        </nav>
        {free && <p>Nesta primeira fase, o cadastro da loja e os anúncios são gratuitos.</p>}
        {erro && (
          <p role="alert" className={panel}>
            Não foi possível concluir. Confira os dados, CNPJ, domínio, limites do plano e
            disponibilidade.{!free && " Para cobranças, consulte o financeiro antes de repetir."}
          </p>
        )}
        {ok && <p role="status">Alterações registradas.</p>}
        {b && (
          <p className={panel}>
            Empresa · {labels[b.status]} {b.note}{" "}
            {b.storefront && b.status === "approved" && (
              <Link className="text-accent-text" href={"/lojas/" + b.slug}>
                Ver vitrine →
              </Link>
            )}
          </p>
        )}
        {(b?.status !== "suspended" || page === "financeiro") && (await content())}
      </div>
    </AppShell>
  );
}
