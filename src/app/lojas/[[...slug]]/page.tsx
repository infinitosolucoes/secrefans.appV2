import { ProgressiveItems } from "@/components/ui/LoadMore";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Button, buttonClasses } from "@/components/ui";
import { getSessionUser } from "@/server/auth/session";
import { ads, guard, media } from "@/features/ads/server";
import { viewer, ticket } from "@/features/ads/analytics";
import { setRegion } from "@/features/ads/actions";
import { money, categories, regions } from "@/features/ads/model";
import { Card } from "@/features/ads/Card";
import { Placement } from "@/features/ads/Placement";
import { Photo, Select, Options, grid, panel, row, title, input } from "@/features/ads/ui";

export default async function Shopping({
  params,
  searchParams,
}: {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ q?: string; categoria?: string; aba?: string }>;
}) {
  guard();
  const { slug } = await params,
    { q = "", categoria = "", aba = "" } = await searchParams;
  if (slug && slug.length > 1) notFound();
  const user = await getSessionUser(),
    db = ads(),
    { region } = await viewer();
  const { data: all } = await db
    .from("businesses")
    .select()
    .eq("status", "approved")
    .eq("storefront", true)
    .order("created_at", { ascending: false });
  const stores =
    all?.filter((b) => (slug ? b.slug === slug[0] : !categoria || b.category === categoria)) ?? [];
  const b = slug ? stores[0] : null;
  if (slug && !b) notFound();
  const saved = user
    ? ((await db.from("shop_favorites").select().eq("user_id", user.id)).data?.map(
        (s) => s.target,
      ) ?? [])
    : [];
  const match = (id: string, text: string) =>
    (aba !== "salvos" || saved.includes(id)) &&
    text.toLowerCase().includes(String(q).toLowerCase());
  const items = stores.length
    ? ((
        await db
          .from("shop_items")
          .select()
          .eq("active", true)
          .in(
            "business_id",
            stores.map((s) => s.id),
          )
          .order("created_at", { ascending: false })
      ).data ?? [])
    : [];
  const context = b?.category || categoria;
  const section = async (kind: string) => {
    const list = items.filter(
      (i) =>
        i.kind === kind &&
        (!i.ends || Date.parse(i.ends) > Date.now()) &&
        match(i.id, i.title + " " + i.description),
    );
    return (
      <section className="space-y-4">
        <h2 className={title}>{kind === "product" ? "Produtos" : "Clube de vantagens"}</h2>
        <Placement slot={kind} context={context} />
        {!list.length && <p className="text-ink-muted">Nenhuma oferta encontrada.</p>}
        <div className={grid}>
          <ProgressiveItems layout="block">
            {await Promise.all(
              list.map(async (i) => {
                const s = stores.find((v) => v.id === i.business_id)!;
                return (
                  <Card
                    key={i.id}
                    logged={!!user}
                    saved={saved.includes(i.id)}
                    store={b ? undefined : "/lojas/" + s.slug}
                    brand={s.name}
                    title={i.title + (i.price ? " · " + money(i.price) : "")}
                    image={await media(i.image || s.logo)}
                    url={i.url}
                    code={i.code}
                    description={
                      i.description +
                      (i.ends
                        ? " · Até " +
                          new Date(i.ends).toLocaleDateString("pt-BR", {
                            timeZone: "America/Sao_Paulo",
                          })
                        : "")
                    }
                    token={await ticket(i.id, s.id, i.kind)}
                  />
                );
              }),
            )}
          </ProgressiveItems>
        </div>
      </section>
    );
  };
  const results = stores.filter((s) => match(s.id, s.name + " " + s.bio));
  return (
    <AppShell user={user} active="/lojas">
      <div className="space-y-8 text-ink">
        <div className={row}>
          <Link href="/lojas">Todas as lojas</Link>
          <Link href="/ofertas">Clube de vantagens</Link>
          {user && <Link href="/lojas?aba=salvos">Salvos</Link>}
          <Link className={buttonClasses("outline", "sm")} href="/anuncie">
            Anuncie aqui
          </Link>
        </div>
        {b ? (
          <>
            <Photo
              src={await media(b.cover)}
              className="max-h-72 w-full rounded-2xl object-cover"
            />
            <Card
              logged={!!user}
              title={b.name}
              brand={"Empresa verificada · " + b.category + " · " + b.region}
              image={await media(b.logo)}
              url={b.site || "https://wa.me/" + b.phone}
              phone={b.site ? b.phone : undefined}
              saved={saved.includes(b.id)}
              description={b.bio}
              token={await ticket(b.id, b.id, "store")}
            />
          </>
        ) : (
          <>
            <div className={panel + " bg-gradient-to-r from-accent/15 to-transparent"}>
              <h1 className="text-4xl font-extrabold tracking-tight">SecretFans Shopping</h1>
              <p>
                Encontre marcas verificadas e descontos exclusivos. A compra é feita diretamente com
                a loja.
              </p>
              <form className={row}>
                <input type="hidden" name="aba" value={aba} />
                <input
                  className={input + " flex-1 min-w-40"}
                  name="q"
                  aria-label="Buscar"
                  defaultValue={q}
                  placeholder="Lojas, produtos e ofertas"
                />
                <select
                  className={input + " max-w-56"}
                  name="categoria"
                  aria-label="Categoria"
                  defaultValue={categoria}
                >
                  <option value="">Todas as categorias</option>
                  <Options items={categories} />
                </select>
                <Button type="submit">Buscar</Button>
              </form>
              <form action={setRegion} className={row}>
                <Select
                  name="region"
                  label="Região para ofertas patrocinadas (opcional)"
                  value={region}
                >
                  <option value="">Brasil</option>
                  <Options items={regions} />
                </Select>
                <Button type="submit" variant="secondary">
                  Salvar região
                </Button>
              </form>
            </div>
            <Placement slot="shopping" context={context} />
            {aba !== "ofertas" && (
              <section className="space-y-4">
                <h2 className={title}>Lojas verificadas</h2>
                <Placement slot="store" context={context} />
                {!results.length && <p>Nenhuma loja encontrada.</p>}
                <div className={grid}>
                  <ProgressiveItems layout="block">
                    {await Promise.all(
                      results.map(async (s) => (
                        <Card
                          key={s.id}
                          logged={!!user}
                          saved={saved.includes(s.id)}
                          brand={s.category + " · " + s.region}
                          title={s.name}
                          description={s.bio}
                          image={await media(s.cover || s.logo)}
                          url={"/lojas/" + s.slug}
                          token={await ticket(s.id, s.id, "store")}
                        />
                      )),
                    )}
                  </ProgressiveItems>
                </div>
              </section>
            )}
          </>
        )}
        {await section("coupon")}
        {aba !== "ofertas" && (await section("product"))}
      </div>
    </AppShell>
  );
}
