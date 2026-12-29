import { ProgressiveItems } from "@/components/ui/LoadMore";
import { MessagesSquare, Sparkles, Users, Clock3 } from "lucide-react";
import {
  inboxFilter,
  inboxFilters,
  inboxSchema,
  inboxUrl,
  routeLabel,
  type InboxFilter,
} from "@/features/support/inbox";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Alert, Badge, buttonClasses, EmptyState, PageHeader } from "@/components/ui";
import { inboxVersion, SUPPORT_PAGE_SIZE, supportPage } from "@/features/support/constants";
import { SupportConversation } from "@/features/support/SupportConversation";
import { SupportRefresh } from "@/features/support/SupportRefresh";
import { formatDateTime, formatRelative } from "@/lib/format";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";

export const metadata: Metadata = { title: "Suporte · Admin" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ conversa?: string; pagina?: string; filtro?: string; lista?: string }>;
}) {
  await requireStaffMfa("support.manage");
  const { conversa, pagina, filtro, lista } = await searchParams;
  const filter = inboxFilter(filtro);
  const listPage = supportPage(lista);
  const page = supportPage(pagina);
  const supabase = await createServerSupabase();

  if (conversa !== undefined) {
    const parsed = z.string().uuid().safeParse(conversa);
    if (!parsed.success) notFound();
    const userId = parsed.data;
    const { data, error } = await supabase
      .from("support_threads")
      .select("profiles(handle, display_name, status)")
      .eq("user_id", userId)
      .maybeSingle();
    if (error)
      return <Alert tone="error">Não foi possível carregar a conversa. Atualize a página.</Alert>;
    if (!data?.profiles) notFound();
    const profile = data.profiles;
    const canSend = profile.status === "active";
    return (
      <>
        <PageHeader
          title={`Conversa com @${profile.handle}`}
          description={profile.display_name || undefined}
          actions={
            <Link href={inboxUrl(filter, listPage)} className={buttonClasses("secondary", "sm")}>
              Voltar às conversas
            </Link>
          }
        />
        {page > 1 && (
          <Link
            className="type-label text-accent-text hover:underline"
            href={inboxUrl(filter, listPage, userId)}
          >
            Ir às mensagens recentes para responder
          </Link>
        )}
        {!canSend && (
          <Alert tone="info">A conta está inativa e o envio de respostas está indisponível.</Alert>
        )}
        <SupportConversation
          userId={userId}
          staff
          page={page}
          canSend={canSend}
          href={(number) => inboxUrl(filter, listPage, userId, number)}
        />
      </>
    );
  }

  const { data, error } = await supabase.rpc("admin_support_inbox", {
    p_filter: filter,
    p_page: page,
    p_size: SUPPORT_PAGE_SIZE,
  });
  const parsed = inboxSchema.safeParse(data);
  if (error || !parsed.success)
    return <Alert tone="error">Não foi possível carregar as conversas. Atualize a página.</Alert>;
  const inbox = parsed.data;
  const hasMore = page * SUPPORT_PAGE_SIZE < inbox[filter];
  return (
    <div className="max-w-5xl">
      {page === 1 && <SupportRefresh filter={filter} version={inboxVersion(inbox.items, inbox)} />}
      <PageHeader
        title="Conversas de suporte"
        description="As conversas que aguardam resposta aparecem primeiro."
        actions={
          <Link href="/super-admin/sofia" className={buttonClasses("secondary", "sm")}>
            Sofia IA
          </Link>
        }
      />
      <nav aria-label="Filtrar conversas" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(Object.keys(inboxFilters) as InboxFilter[]).map((key) => {
          const Icon = { todas: MessagesSquare, sofia: Sparkles, equipe: Users, pendentes: Clock3 }[
            key
          ];
          return (
            <Link
              key={key}
              href={inboxUrl(key)}
              aria-current={key === filter ? "page" : undefined}
              className="flex flex-col gap-2 rounded-lg border border-border bg-surface-alt px-3 py-3 text-ink hover:border-accent aria-[current=page]:border-accent aria-[current=page]:text-accent-text"
            >
              <span className="flex items-center justify-between text-xl font-semibold tabular-nums">
                {inbox[key]}
                <Icon size={18} aria-hidden />
              </span>
              <span className="text-sm font-medium">{inboxFilters[key]}</span>
            </Link>
          );
        })}
      </nav>
      <p className="my-4 type-caption text-ink-muted">
        {filter === "equipe"
          ? "Inclui encaminhamentos já atendidos. Pedidos diretos de atendimento humano ficam em Todas."
          : filter === "sofia"
            ? "Veja a última resposta da Sofia em cada conversa, mesmo quando a equipe assumiu depois."
            : filter === "pendentes"
              ? "Inclui pedidos diretos de atendimento humano e conversas encaminhadas."
              : "Uma conversa pode ter respostas da Sofia e encaminhamentos. Cada filtro conta a conversa uma única vez."}
      </p>
      {inbox.items.length === 0 ? (
        <EmptyState
          title={
            page > 1
              ? "Nenhuma conversa nesta página"
              : filter === "equipe"
                ? "Nenhuma conversa encaminhada pela Sofia"
                : filter === "sofia"
                  ? "A Sofia ainda não respondeu no suporte"
                  : filter === "pendentes"
                    ? "Nenhuma conversa aguardando resposta"
                    : "Nenhuma conversa de suporte"
          }
        />
      ) : (
        <ul className="mb-4 divide-y divide-border rounded-lg border border-border bg-surface-alt">
          <ProgressiveItems layout="list">
            {inbox.items.map((thread) => {
              const label =
                routeLabel(thread.support_route) ??
                (thread.from_sofia ? "Sofia IA" : thread.from_staff ? "Equipe" : "Usuário");
              return (
                <li key={thread.user_id}>
                  <Link
                    className="block rounded-lg px-4 py-4 hover:bg-surface"
                    href={inboxUrl(filter, page, thread.user_id, thread.message_page)}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="max-w-full truncate font-semibold text-ink">
                        {thread.display_name || "@" + thread.handle}
                      </span>
                      {thread.display_name && (
                        <span className="type-caption text-ink-muted">@{thread.handle}</span>
                      )}
                      <span className="ml-auto">
                        <Badge tone={thread.awaiting_reply ? "warning" : "success"}>
                          {thread.awaiting_reply ? "Aguardando resposta" : "Respondida"}
                        </Badge>
                      </span>
                    </div>
                    <p className="my-2 line-clamp-2 text-sm text-ink [overflow-wrap:anywhere]">
                      {thread.from_sofia
                        ? thread.preview.replace(/^Sofia IA: /, "")
                        : thread.preview}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 type-caption text-ink-muted">
                      <span className={thread.from_sofia ? "font-semibold text-accent-text" : ""}>
                        {label}
                      </span>
                      <time dateTime={thread.event_at} title={formatDateTime(thread.event_at)}>
                        {formatRelative(thread.event_at)}
                      </time>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ProgressiveItems>
        </ul>
      )}
      {(page > 1 || hasMore) && (
        <nav aria-label="Páginas de conversas" className="flex gap-2">
          {page > 1 && (
            <Link href={inboxUrl(filter, page - 1)} className={buttonClasses("secondary", "sm")}>
              Anterior
            </Link>
          )}
          {hasMore && (
            <Link href={inboxUrl(filter, page + 1)} className={buttonClasses("secondary", "sm")}>
              Próxima
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
