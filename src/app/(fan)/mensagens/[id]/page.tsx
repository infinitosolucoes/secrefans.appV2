import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Avatar } from "@/components/domain/Avatar";
import { Alert } from "@/components/ui";
import { requireUser } from "@/server/auth/session";
import { UUID_RE } from "@/features/content/constants";
import { ReportButton } from "@/features/content/interactions";
import { toggleBlockAction } from "@/features/messages/actions";
import { MessageBubble } from "@/features/messages/MessageBubble";
import { MessageComposer } from "@/features/messages/MessageComposer";
import { MessagesShell } from "@/features/messages/MessagesShell";
import { getConversation, getInbox } from "@/features/messages/queries";
import { ReadReceipts } from "@/features/messages/RealtimeRefresher";
import { OnlineIndicator } from "@/features/messages/ChatPresence";
import { TypingIndicator } from "@/features/messages/TypingIndicator";

export const metadata: Metadata = { title: "Conversa", robots: { index: false } };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pagina?: string }>;
}) {
  const { id } = await params;
  const page = Number((await searchParams).pagina ?? 1);
  if (!Number.isSafeInteger(page * 100) || page < 1 || !Number.isInteger(page)) notFound();
  if (!UUID_RE.test(id)) notFound();
  const user = await requireUser(`/mensagens/${id}`);
  const [conv, inbox] = await Promise.all([getConversation(id, user.id, page), getInbox(user.id)]);
  if (!conv) notFound();
  const pill =
    "inline-flex h-10 items-center gap-2 rounded-pill border border-border px-4 type-label text-ink hover:border-accent";

  return (
    <AppShell
      user={user}
      active="/mensagens"
      activeContact={conv.other.id}
      chatContacts={[conv.other.id, ...inbox.map((c) => c.otherId)]}
    >
      <ReadReceipts
        conversationId={conv.id}
        pendingIds={conv.messages.filter((m) => m.pendingRead).map((m) => m.id)}
      />
      <h1 className="mb-6 text-[34px] leading-10 font-extrabold text-ink">Mensagens</h1>
      <MessagesShell userId={user.id} inbox={inbox} activeId={conv.id}>
        <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
          <Link href="/mensagens" className="type-label text-accent-text hover:underline lg:hidden">
            ←
          </Link>
          <span className="relative shrink-0">
            <Avatar path={conv.other.avatar} name={conv.other.name} className="size-[46px]" />
            <OnlineIndicator id={conv.other.id} />
          </span>
          <div className="min-w-0 flex-1 max-sm:basis-1/2">
            {conv.other.handle ? (
              <Link
                href={`/${conv.other.handle}`}
                className="block truncate type-body-strong text-ink hover:underline"
              >
                {conv.other.name}
              </Link>
            ) : (
              <p className="type-body-strong text-ink">{conv.other.name}</p>
            )}
            <p className="flex flex-wrap gap-x-2 type-caption text-ink-muted">
              {conv.other.handle && <span className="truncate">@{conv.other.handle}</span>}
              <TypingIndicator conversationId={conv.id}>
                <OnlineIndicator id={conv.other.id} label />
              </TypingIndicator>
            </p>
          </div>
          <form action={toggleBlockAction}>
            <input type="hidden" name="otherId" value={conv.other.id} />
            <input type="hidden" name="conversationId" value={conv.id} />
            <input type="hidden" name="block" value={conv.blockedByMe ? "0" : "1"} />
            <button type="submit" className={pill}>
              <Ban className="size-4" aria-hidden />
              {conv.blockedByMe ? "Desbloquear" : "Bloquear"}
            </button>
          </form>
          <ReportButton targetType="profile" targetId={conv.other.id} loggedIn />
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {conv.hasOlder && (
            <Link className={pill} href={`/mensagens/${id}?pagina=${page + 1}`}>
              Mensagens anteriores
            </Link>
          )}
          {conv.messages.length === 0 && page === 1 ? (
            <p className="py-8 text-center type-body text-ink-muted">
              Diga olá! As mensagens são privadas entre vocês dois.
            </p>
          ) : (
            <ol className="flex flex-col gap-3" aria-label="Mensagens da conversa">
              {conv.messages.map((m) => (
                <MessageBubble key={m.id} message={m} conversationId={conv.id} />
              ))}
            </ol>
          )}
          {page > 1 && (
            <Link className={pill} href={`/mensagens/${id}?pagina=${page - 1}`}>
              Mensagens mais recentes
            </Link>
          )}
        </div>

        <div className="border-t border-border p-4">
          {conv.blockedByMe ? (
            <Alert tone="info">
              Você bloqueou esta pessoa. Desbloqueie para voltar a conversar.
            </Alert>
          ) : (
            <MessageComposer
              userId={user.id}
              conversationId={conv.id}
              canAttach={conv.iAmCreator}
            />
          )}
        </div>
      </MessagesShell>
    </AppShell>
  );
}
