import { routeLabel } from "./inbox";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Alert, buttonClasses } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { createServerSupabase } from "@/server/auth/supabase";
import { SUPPORT_PAGE_SIZE } from "./constants";
import { SupportComposer } from "./SupportComposer";
import { SupportRefresh } from "./SupportRefresh";

export async function SupportConversation({
  userId,
  staff = false,
  page,
  href,
  canSend = true,
}: {
  userId: string;
  staff?: boolean;
  page: number;
  href: (page: number) => string;
  canSend?: boolean;
}) {
  const supabase = await createServerSupabase();
  const start = (page - 1) * SUPPORT_PAGE_SIZE;
  const { data, error } = await supabase
    .from("support_messages")
    .select("id, from_staff, from_sofia, support_route, body, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(start, start + SUPPORT_PAGE_SIZE);

  if (error)
    return <Alert tone="error">Não foi possível carregar a conversa. Atualize a página.</Alert>;
  const messages = data.slice(0, SUPPORT_PAGE_SIZE).reverse();
  const hasOlder = data.length > SUPPORT_PAGE_SIZE;

  return (
    <section aria-label="Conversa com o suporte" className="flex max-w-3xl flex-col gap-4">
      {page === 1 && <SupportRefresh userId={userId} version={data[0]?.id ?? ""} />}
      {(page > 1 || hasOlder) && (
        <nav aria-label="Histórico da conversa" className="flex flex-wrap gap-2">
          {page > 1 && (
            <Link href={href(page - 1)} className={buttonClasses("secondary", "sm")}>
              Mais recentes
            </Link>
          )}
          {hasOlder && (
            <Link href={href(page + 1)} className={buttonClasses("secondary", "sm")}>
              Mais antigas
            </Link>
          )}
        </nav>
      )}
      {messages.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {messages.map((message) => {
            const routing = staff ? routeLabel(message.support_route) : null;
            const mine = staff === message.from_staff;
            const author = message.from_sofia
              ? "Sofia IA · Resposta automática"
              : mine
                ? "Você"
                : staff
                  ? "Usuário"
                  : "Equipe SecretFans";
            return (
              <li
                key={message.id}
                className={cn(
                  "max-w-[85%] rounded-lg border border-border px-4 py-3",
                  mine ? "self-end bg-surface-alt" : "self-start bg-surface",
                )}
              >
                <div className="flex flex-wrap items-center gap-x-3 type-caption text-ink-muted">
                  <span className="font-semibold">{author}</span>
                  <time dateTime={message.created_at}>{formatRelative(message.created_at)}</time>
                </div>
                {routing && (
                  <p className="mt-1 type-caption font-semibold text-accent-text">{routing}</p>
                )}
                <p className="mt-1 whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">
                  {message.from_sofia ? message.body.replace(/^Sofia IA: /, "") : message.body}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        page === 1 && (
          <p className="text-ink-muted">Envie uma mensagem para iniciar o atendimento.</p>
        )
      )}
      {!staff && page === 1 && messages.at(-1)?.from_staff === false && (
        <p role="status" className="type-caption text-ink-muted">
          Sua mensagem está na fila da equipe. Você receberá uma notificação quando alguém
          responder.
        </p>
      )}
      {page === 1 && canSend && (
        <SupportComposer key={userId} requestId={randomUUID()} recipient={staff ? userId : null} />
      )}
    </section>
  );
}
