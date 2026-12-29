import { automaticBatch, afterCreation } from "@/lib/pagination";
import { LoadMore } from "@/components/ui/LoadMore";
import { PAGE_SIZE, type Position } from "@/features/content/feed-pagination";
import type { Metadata } from "next";
import Link from "next/link";
import { Lock, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Alert,
  Badge,
  buttonClasses,
  Card,
  CardTitle,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { Table, Td, THead, Tr } from "@/components/ui/Table";
import { formatDateTime } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { deleteDraftAction, setPostStatusAction } from "@/features/content/actions";
import {
  formatBRL,
  STATUS_LABEL,
  VISIBILITY_LABEL,
  type PostStatus,
  type PostVisibility,
} from "@/features/content/constants";

export const metadata: Metadata = { title: "Creator Studio" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ salvo?: string }>;
}) {
  const user = await requireUser("/estudio/publicacoes");
  const { salvo } = await searchParams;
  const isCreator = user.roles.includes("creator");

  if (!isCreator)
    return (
      <AppShell user={user} active="/estudio/publicacoes">
        <PageHeader eyebrow="Para criadores" title="Creator Studio" />
        <Card>
          <Lock className="mb-2 size-6 text-accent-text" aria-hidden />
          <CardTitle>Verifique sua identidade para começar</CardTitle>
          <p className="mt-2 type-body text-ink-muted">
            Publicação, pacotes e recebimentos ficam bloqueados até a aprovação da sua verificação.
          </p>
          <Link href="/estudio/verificacao" className={`${buttonClasses("primary", "md")} mt-4`}>
            Iniciar verificação
          </Link>
        </Card>
      </AppShell>
    );

  const supabase = await createServerSupabase();

  const [list, { data: stats }, { count: drafts }] = await Promise.all([
    getStudioPosts(user.id),
    supabase.rpc("creator_stats", { p_creator_id: user.id }).single(),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("creator_id", user.id)
      .eq("status", "draft"),
  ]);

  return (
    <AppShell user={user} active="/estudio/publicacoes">
      <PageHeader
        eyebrow="Studio"
        title={`Olá, ${user.displayName || user.handle}`}
        description="Suas publicações e o resumo do seu perfil."
        actions={
          <Link href="/estudio/publicar" className={buttonClasses("primary", "md")}>
            <Plus className="size-4" aria-hidden />
            Nova publicação
          </Link>
        }
      />
      {salvo && (
        <div className="mb-6">
          <Alert tone="success">Publicação salva.</Alert>
        </div>
      )}

      <dl className="mb-6 grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-surface-alt @[30rem]/page:gap-3 @[30rem]/page:divide-x-0 @[30rem]/page:border-0 @[30rem]/page:bg-transparent">
        {[
          { label: "Seguidores", value: stats?.followers ?? 0 },
          { label: "Publicações no ar", value: stats?.posts ?? 0 },
          { label: "Rascunhos", value: drafts ?? 0 },
        ].map((s) => (
          <div
            key={s.label}
            className="flex flex-col gap-1 px-1 py-3 text-center @[30rem]/page:rounded-lg @[30rem]/page:border @[30rem]/page:border-border @[30rem]/page:bg-surface-alt @[30rem]/page:p-4 @[30rem]/page:text-left"
          >
            <dt className="type-caption text-balance text-ink-muted">{s.label}</dt>
            <dd className="mt-auto text-xl font-extrabold text-ink tabular-nums @[30rem]/page:text-3xl">
              {s.value}
            </dd>
          </div>
        ))}
      </dl>
      {list.length === 0 ? (
        <EmptyState
          title="Nenhuma publicação ainda"
          description="Publique fotos grátis para atrair seguidores, ou deixe posts prontos para assinantes e PPV."
          action={
            <Link href="/estudio/publicar" className={buttonClasses("outline", "sm")}>
              Criar a primeira
            </Link>
          }
        />
      ) : (
        <Table caption="Suas publicações" minWidth={760}>
          <THead columns={["Publicação", "Tipo", "Status", "Data", "Ações"]} />
          <tbody>
            <StudioBatch key={list[0]?.id} viewerId={user.id} rows={list} batch={1} />
          </tbody>
        </Table>
      )}
    </AppShell>
  );
}

async function getStudioPosts(viewerId: string, position?: Position) {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("posts")
    .select(
      "id, body, visibility, price_cents, status, published_at, created_at, removed_reason, content_attested_at, post_media(count)",
    )
    .eq("creator_id", viewerId)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(PAGE_SIZE + 1);
  if (position) query = query.or(afterCreation(position));
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}
function StudioBatch({
  viewerId,
  rows,
  batch,
}: {
  viewerId: string;
  rows: Awaited<ReturnType<typeof getStudioPosts>>;
  batch: number;
}) {
  const list = rows.slice(0, PAGE_SIZE);
  const last = list.at(-1);
  const position = last && { at: last.created_at, id: last.id };
  async function load() {
    "use server";
    const user = await requireUser("/estudio/publicacoes");
    if (user.id !== viewerId || !user.roles.includes("creator") || !position)
      throw new Error("Sessão alterada");
    const more = await getStudioPosts(viewerId, position);
    return <StudioBatch rows={more} viewerId={viewerId} batch={batch + 1} />;
  }
  return (
    <>
      {list.map((p) => {
        const status = p.status as PostStatus;
        const mediaCount = (p.post_media as unknown as Array<{ count: number }>)[0]?.count ?? 0;
        return (
          <Tr key={p.id}>
            <Td>
              <span className="line-clamp-2 max-w-md text-ink">
                {p.body || <span className="text-ink-muted">(sem texto)</span>}
              </span>
              <span className="block type-caption text-ink-muted">
                {mediaCount} {mediaCount === 1 ? "arquivo" : "arquivos"}
              </span>
            </Td>
            <Td>
              {p.visibility === "ppv"
                ? `PPV · ${formatBRL(p.price_cents)}`
                : VISIBILITY_LABEL[p.visibility as PostVisibility]}
            </Td>
            <Td>
              <Badge
                tone={
                  status === "published" ? "success" : status === "removed" ? "danger" : "neutral"
                }
              >
                {STATUS_LABEL[status]}
              </Badge>
              {status === "removed" && p.removed_reason && (
                <p className="mt-1 max-w-xs type-caption text-ink-muted">
                  Motivo: {p.removed_reason}
                </p>
              )}
            </Td>
            <Td nowrap>{formatDateTime(p.published_at ?? p.created_at)}</Td>
            <Td>
              <div className="flex flex-wrap gap-2">
                {status === "published" && (
                  <>
                    <Link href={`/p/${p.id}`} className={buttonClasses("ghost", "sm")}>
                      Ver
                    </Link>
                    <form action={setPostStatusAction}>
                      <input type="hidden" name="postId" value={p.id} />
                      <input type="hidden" name="status" value="draft" />
                      <button type="submit" className={buttonClasses("secondary", "sm")}>
                        Despublicar
                      </button>
                    </form>
                  </>
                )}
                {status === "draft" && (
                  <>
                    <form
                      action={setPostStatusAction}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="postId" value={p.id} />
                      <input type="hidden" name="status" value="published" />
                      {!p.content_attested_at && (
                        <label className="flex max-w-56 items-start gap-1.5 type-caption text-ink-muted">
                          <input type="checkbox" name="attest" required className="mt-0.5" />
                          Tenho os direitos e todos que aparecem são +18 e consentiram.
                        </label>
                      )}
                      <button type="submit" className={buttonClasses("primary", "sm")}>
                        Publicar
                      </button>
                    </form>
                    <form action={deleteDraftAction}>
                      <input type="hidden" name="postId" value={p.id} />
                      <button type="submit" className={buttonClasses("danger", "sm")}>
                        Excluir
                      </button>
                    </form>
                  </>
                )}
              </div>
            </Td>
          </Tr>
        );
      })}
      {rows.length > PAGE_SIZE && (
        <LoadMore layout="table" columns={5} automatic={automaticBatch(batch)} load={load} />
      )}
    </>
  );
}
