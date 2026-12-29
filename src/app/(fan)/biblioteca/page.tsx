import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import Link from "next/link";
import { Eye, LockOpen } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Avatar } from "@/components/domain/Avatar";
import { MediaPlaceholder } from "@/components/ui";
import { Badge, buttonClasses, EmptyState, LinkTabs } from "@/components/ui";
import { Table, Td, THead, Tr } from "@/components/ui/Table";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import {
  formatBRL,
  formatMediaCount,
  PACKAGE_COVER_BUCKET,
  publicImageUrl,
} from "@/features/content/constants";
import { cancelSubscriptionAction } from "@/features/commerce/actions";
import { type OrderKind } from "@/features/commerce/constants";

export const metadata: Metadata = { title: "Biblioteca" };

const TABS = [
  { aba: "", label: "Pacotes" },
  { aba: "ppv", label: "PPV" },
  { aba: "assinaturas", label: "Assinaturas" },
] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const user = await requireUser("/biblioteca");
  const { aba = "" } = await searchParams;
  const tab = TABS.find((t) => t.aba === aba)?.aba ?? "";
  const supabase = await createServerSupabase();

  const [{ data: orders }, { data: entitlements }, { data: subs }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, kind, target_id, creator_id, description, gross_cents, status, method, created_at, paid_at",
      )
      .eq("buyer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("entitlements")
      .select("order_id, kind, target_id, revoked_at")
      .eq("user_id", user.id),
    supabase
      .from("subscriptions")
      .select("creator_id, price_cents, status, current_period_end, cancel_at_period_end")
      .eq("fan_id", user.id)
      .order("current_period_end", { ascending: false }),
  ]);
  const active = new Map(
    (entitlements ?? []).filter((e) => !e.revoked_at).map((e) => [e.order_id, e]),
  );
  const creatorIds = [
    ...new Set([
      ...(orders ?? []).map((o) => o.creator_id),
      ...(subs ?? []).map((s) => s.creator_id),
    ]),
  ];
  const { data: creators } = creatorIds.length
    ? await supabase.from("public_profiles").select("id, handle, display_name").in("id", creatorIds)
    : {
        data: [] as Array<{
          id: string | null;
          handle: string | null;
          display_name: string | null;
        }>,
      };
  const creatorBy = new Map((creators ?? []).map((c) => [c.id, c]));
  const creatorName = (id: string) => {
    const c = creatorBy.get(id);
    return c?.display_name || c?.handle || "Criador";
  };

  const owned = (kind: OrderKind) =>
    (orders ?? []).filter((o) => o.kind === kind && o.status === "paid" && active.has(o.id));

  // PPV: publicações e mensagens pagas desbloqueadas (mensagem leva de volta à conversa).
  const ppvItems = [...owned("ppv"), ...owned("message")].sort(
    (a, b) => +new Date(b.paid_at ?? b.created_at) - +new Date(a.paid_at ?? a.created_at),
  );
  const versionIds = owned("package").map((o) => o.target_id);
  const { data: versions } = versionIds.length
    ? await supabase
        .from("package_versions")
        .select("id, version, cover_path, package_items(kind)")
        .in("id", versionIds)
    : {
        data: [] as Array<{
          id: string;
          version: number;
          cover_path: string | null;
          package_items: Array<{ kind: string }>;
        }>,
      };
  const versionBy = new Map((versions ?? []).map((v) => [v.id, v]));
  const messageIds = owned("message").map((o) => o.target_id);
  const { data: msgConvs } = messageIds.length
    ? await supabase.from("messages").select("id, conversation_id").in("id", messageIds)
    : { data: [] as Array<{ id: string; conversation_id: string }> };
  const convByMessage = new Map((msgConvs ?? []).map((m) => [m.id, m.conversation_id]));

  const subsSection =
    (subs ?? []).length === 0 ? (
      <EmptyState
        title="Nenhuma assinatura"
        description="Assine criadores para ver as publicações exclusivas."
      />
    ) : (
      <Table caption="Assinaturas ativas" minWidth={640}>
        <THead columns={["Criador", "Valor", "Renova em", "Status", ""]} />
        <tbody>
          <ProgressiveItems layout="table" columns={5}>
            {(subs ?? []).map((s) => {
              const valid = new Date(s.current_period_end) > new Date();
              const c = creatorBy.get(s.creator_id);
              const cname = creatorName(s.creator_id);
              return (
                <Tr key={s.creator_id}>
                  <Td>
                    <Link
                      href={`/${c?.handle ?? ""}`}
                      className="flex items-center gap-3 font-semibold text-ink hover:underline"
                    >
                      <Avatar path={null} name={cname} size="sm" className="size-8 text-xs" />
                      {cname}
                    </Link>
                  </Td>
                  <Td nowrap>{formatBRL(s.price_cents)}/mês</Td>
                  <Td nowrap>{formatDate(s.current_period_end)}</Td>
                  <Td>
                    {!valid || s.status === "expired" ? (
                      <Badge>Encerrada</Badge>
                    ) : s.status === "canceled" ? (
                      <Badge tone="warning">
                        Cancelada · acesso até {formatDate(s.current_period_end)}
                      </Badge>
                    ) : (
                      <Badge tone="success">Ativa</Badge>
                    )}
                  </Td>
                  <Td>
                    <div className="text-right">
                      {valid && s.status === "active" ? (
                        <form action={cancelSubscriptionAction}>
                          <input type="hidden" name="creatorId" value={s.creator_id} />
                          <button
                            type="submit"
                            className="type-label text-accent-text hover:underline"
                          >
                            Cancelar
                          </button>
                        </form>
                      ) : (
                        <Link
                          href={`/checkout?tipo=assinatura&id=${s.creator_id}`}
                          className="type-label text-accent-text hover:underline"
                        >
                          {valid ? "Reativar" : "Assinar de novo"}
                        </Link>
                      )}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </ProgressiveItems>
        </tbody>
      </Table>
    );

  return (
    <AppShell user={user} active="/biblioteca">
      <header className="mb-6">
        <h1 className="page-headline text-ink">Biblioteca</h1>
        <p className="mt-1 type-body text-ink-muted">
          Tudo o que você comprou, sempre na versão adquirida.
        </p>
      </header>
      <div className="mb-6">
        <LinkTabs
          items={TABS.map((t) => ({
            href: t.aba ? `/biblioteca?aba=${t.aba}` : "/biblioteca",
            label: t.label,
          }))}
          active={tab ? `/biblioteca?aba=${tab}` : "/biblioteca"}
        />
      </div>

      {tab === "" &&
        (owned("package").length === 0 ? (
          <EmptyState
            title="Nenhum pacote comprado"
            description="Os pacotes que você comprar ficam aqui, na versão adquirida."
            action={
              <Link href="/explorar" className={buttonClasses("outline", "sm")}>
                Explorar criadores
              </Link>
            }
          />
        ) : (
          <ul className="catalog-grid">
            <ProgressiveItems layout="list">
              {owned("package").map((o) => {
                const v = versionBy.get(o.target_id);
                const items = v?.package_items ?? [];
                const photos = items.filter((i) => i.kind === "image").length;
                const videos = items.filter((i) => i.kind === "video").length;
                const cover = publicImageUrl(PACKAGE_COVER_BUCKET, v?.cover_path);
                return (
                  <li
                    key={o.id}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-surface-alt p-4"
                  >
                    <div className="relative aspect-[250/156] overflow-hidden rounded-md border border-border">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element -- capa pública escolhida pelo criador
                        <img
                          src={cover}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <MediaPlaceholder className="absolute inset-0" />
                      )}
                      <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1.5 rounded-pill border border-success bg-surface/80 px-3 type-caption font-bold text-success">
                        <LockOpen className="size-3.5" aria-hidden />
                        Liberado
                      </span>
                    </div>
                    <div>
                      <h2 className="type-body-strong text-ink">
                        {o.description.replace(/^Pacote · /, "")}
                      </h2>
                      <p className="type-caption text-ink-muted">
                        {creatorName(o.creator_id)}
                        {v
                          ? ` · ${formatMediaCount(photos, videos)}`
                          : ` · comprado em ${formatDate(o.paid_at)}`}
                      </p>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2">
                      <span className="inline-flex h-9 items-center rounded-pill border border-border px-3 type-caption font-semibold text-ink-muted">
                        Versão adquirida{v ? `: v${v.version}` : ""}
                      </span>
                      <Link
                        href={`/biblioteca/pacote/${o.target_id}`}
                        className="inline-flex h-11 items-center gap-2 rounded-pill border border-border px-4 type-label font-bold text-ink hover:border-accent"
                      >
                        <Eye className="size-4" aria-hidden />
                        Abrir
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ProgressiveItems>
          </ul>
        ))}

      {tab === "" && (
        <section className="mt-10" aria-labelledby="assinaturas-ativas">
          <h2 id="assinaturas-ativas" className="mb-4 type-feature-title text-ink">
            Assinaturas ativas
          </h2>
          {subsSection}
        </section>
      )}

      {tab === "ppv" &&
        (ppvItems.length === 0 ? (
          <EmptyState
            title="Nenhum PPV desbloqueado"
            description="Publicações e mensagens pagas que você desbloquear ficam aqui."
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            <ProgressiveItems layout="list">
              {ppvItems.map((o) => {
                const isMessage = o.kind === "message";
                const conv = isMessage ? convByMessage.get(o.target_id) : null;
                return (
                  <li
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="type-label text-ink">
                        {isMessage && <Badge tone="accent">Mensagem</Badge>}{" "}
                        {o.description.replace(/^(PPV|Mensagem paga) · ?/, "") ||
                          "Mensagem exclusiva"}
                      </p>
                      <p className="type-caption text-ink-muted">
                        {creatorName(o.creator_id)} · {formatDate(o.paid_at)}
                      </p>
                    </div>
                    {isMessage ? (
                      conv && (
                        <Link
                          href={`/mensagens/${conv}`}
                          className={buttonClasses("secondary", "sm")}
                        >
                          Ver mensagem
                        </Link>
                      )
                    ) : (
                      <Link href={`/p/${o.target_id}`} className={buttonClasses("secondary", "sm")}>
                        Ver publicação
                      </Link>
                    )}
                  </li>
                );
              })}
            </ProgressiveItems>
          </ul>
        ))}

      {tab === "assinaturas" && subsSection}
    </AppShell>
  );
}
