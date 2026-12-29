import { ProgressiveItems } from "@/components/ui/LoadMore";
import Link from "next/link";
import { Avatar } from "@/components/domain/Avatar";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import type { InboxItem } from "./queries";
import { MessageReceipt } from "./MessageReceipt";
import { OnlineIndicator } from "./ChatPresence";
import { TypingIndicator, TypingProvider } from "./TypingIndicator";

/**
 * Casca de duas colunas do canvas "Mensagens": lista de conversas à esquerda e a conversa aberta
 * à direita. No mobile mostra só uma coluna (a lista, ou a conversa quando há uma aberta).
 */
export function MessagesShell({
  userId,
  inbox,
  activeId,
  children,
}: {
  userId: string;
  inbox: InboxItem[];
  activeId?: string;
  children: React.ReactNode;
}) {
  return (
    <TypingProvider key={userId} userId={userId}>
      <div className="grid min-h-[clamp(20rem,68dvh,40rem)] overflow-hidden rounded-lg border border-border bg-surface-alt/30 @[48rem]/page:grid-cols-[340px_1fr]">
        <nav
          aria-label="Conversas"
          className={cn(
            "min-w-0 flex-col gap-1 border-border p-3 @[48rem]/page:border-r",
            activeId ? "hidden @[48rem]/page:flex" : "flex",
          )}
        >
          {inbox.length === 0 && (
            <p className="px-3 py-6 text-center type-label font-normal text-ink-muted">
              Nenhuma conversa ainda.
            </p>
          )}
          <ProgressiveItems layout="block" key={activeId}>
            {inbox.map((c) => {
              const on = c.id === activeId;
              return (
                <Link
                  key={c.id}
                  href={`/mensagens/${c.id}`}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border px-3 py-3",
                    on ? "border-accent bg-surface-alt" : "border-transparent hover:bg-surface-alt",
                  )}
                >
                  <span className="relative shrink-0">
                    <Avatar path={c.otherAvatar} name={c.otherName} className="size-[46px]" />
                    <OnlineIndicator id={c.otherId} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate type-label font-bold text-ink">
                        {c.otherName}
                        {c.iAmCreator && <span className="font-normal text-ink-muted"> · fã</span>}
                      </span>
                      {c.lastAt && (
                        <time dateTime={c.lastAt} className="shrink-0 type-caption text-ink-muted">
                          {formatRelative(c.lastAt)}
                        </time>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          "truncate type-label font-normal",
                          c.unread ? "text-ink" : "text-ink-muted",
                        )}
                      >
                        <TypingIndicator conversationId={c.id}>
                          <MessageReceipt status={c.receipt} />
                          {c.preview}
                        </TypingIndicator>
                      </p>
                      {c.unread > 0 && (
                        <span
                          className="size-2.5 shrink-0 rounded-full bg-accent shadow-glow-sm"
                          role="img"
                          aria-label={`${c.unread} não lidas`}
                        />
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </ProgressiveItems>
        </nav>
        <section
          aria-label="Conversa"
          className={cn("min-w-0 flex-col", activeId ? "flex" : "hidden @[48rem]/page:flex")}
        >
          {children}
        </section>
      </div>
    </TypingProvider>
  );
}
