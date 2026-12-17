import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Alert, buttonClasses, EmptyState, PageHeader } from "@/components/ui";
import { SUPPORT_INBOX_PATH, SUPPORT_PAGE_SIZE, supportPage } from "@/features/support/constants";
import { SupportConversation } from "@/features/support/SupportConversation";
import { SupportRefresh } from "@/features/support/SupportRefresh";
import { formatRelative } from "@/lib/format";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";

export const metadata: Metadata = { title: "Suporte · Admin" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ conversa?: string; pagina?: string }>;
}) {
  await requireStaffMfa("support.manage");
  const { conversa, pagina } = await searchParams;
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
            <Link href={SUPPORT_INBOX_PATH} className={buttonClasses("secondary", "sm")}>
              Voltar às conversas
            </Link>
          }
        />
        {!canSend && (
          <Alert tone="info">A conta está inativa e o envio de respostas está indisponível.</Alert>
        )}
        <SupportConversation
          userId={userId}
          staff
          page={page}
          canSend={canSend}
          href={(number) => `${SUPPORT_INBOX_PATH}?conversa=${userId}&pagina=${number}`}
        />
      </>
    );
  }

  const start = (page - 1) * SUPPORT_PAGE_SIZE;
  const { data, error } = await supabase
    .from("support_threads")
    .select("user_id, updated_at, awaiting_reply, profiles(handle, display_name)")
    .order("awaiting_reply", { ascending: false })
    .order("updated_at", { ascending: false })
    .order("user_id")
    .range(start, start + SUPPORT_PAGE_SIZE);
  const threads = data?.slice(0, SUPPORT_PAGE_SIZE) ?? [];
  const hasMore = (data?.length ?? 0) > SUPPORT_PAGE_SIZE;

  return (
    <>
      {page === 1 && <SupportRefresh />}
      <PageHeader
        title="Conversas de suporte"
        description="Fãs e criadores podem chamar a equipe nas telas de Notificações e Mensagens."
        actions={
          <Link href="/super-admin/comunicados" className={buttonClasses("secondary", "sm")}>
            Comunicados
          </Link>
        }
      />
      {error ? (
        <Alert tone="error">Não foi possível carregar as conversas. Atualize a página.</Alert>
      ) : threads.length === 0 ? (
        <EmptyState title="Nenhuma conversa nesta página" />
      ) : (
        <ul className="mb-4 max-w-3xl divide-y divide-border rounded-lg border border-border bg-surface-alt">
          {threads.map((thread) => (
            <li key={thread.user_id}>
              <Link
                href={`${SUPPORT_INBOX_PATH}?conversa=${thread.user_id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-surface"
              >
                <span className="flex-1 font-semibold text-ink">
                  {thread.profiles?.display_name || `@${thread.profiles?.handle ?? thread.user_id}`}
                </span>
                <span className="type-caption text-ink-muted">
                  {thread.awaiting_reply ? "Aguardando resposta" : "Respondida"}
                </span>
                <time dateTime={thread.updated_at} className="type-caption text-ink-muted">
                  {formatRelative(thread.updated_at)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || hasMore) && (
        <nav aria-label="Páginas de conversas" className="flex gap-2">
          {page > 1 && (
            <Link
              href={`${SUPPORT_INBOX_PATH}?pagina=${page - 1}`}
              className={buttonClasses("secondary", "sm")}
            >
              Anterior
            </Link>
          )}
          {hasMore && (
            <Link
              href={`${SUPPORT_INBOX_PATH}?pagina=${page + 1}`}
              className={buttonClasses("secondary", "sm")}
            >
              Próxima
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
