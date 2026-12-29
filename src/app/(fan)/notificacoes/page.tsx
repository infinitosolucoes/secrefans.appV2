import { automaticBatch } from "@/lib/pagination";
import { LoadMore } from "@/components/ui/LoadMore";
import { PAGE_SIZE } from "@/features/content/feed-pagination";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Banknote,
  Bell,
  CalendarClock,
  Heart,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  CreditCard,
  Crown,
  Gift,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, buttonClasses, EmptyState, PageHeader } from "@/components/ui";
import { SUPPORT_PATH } from "@/features/support/constants";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { markAllNotificationsReadAction } from "@/features/notifications/actions";
import { NotificationPrefsForm } from "@/features/notifications/NotificationPrefsForm";
import { NotificationsRealtime } from "@/features/notifications/NotificationsRealtime";
import {
  getNotificationPrefs,
  getNotifications,
  getUnreadNotifications,
} from "@/features/notifications/queries";

export const metadata: Metadata = { title: "Notificações" };

const ICONS: Record<string, LucideIcon> = {
  sale: ShoppingBag,
  tip: Gift,
  new_subscriber: Crown,
  renewal: Crown,
  payment_failed: CreditCard,
  message: MessageCircle,
  new_post: Sparkles,
  new_follower: UserPlus,
  payout: Banknote,
  like: Heart,
  comment: MessageSquare,
  verification: ShieldCheck,
  subscription_expiring: CalendarClock,
  platform_announcement: Megaphone,
};

export default async function Page() {
  const user = await requireUser("/notificacoes");
  const [items, prefs, unread] = await Promise.all([
    getNotifications(PAGE_SIZE + 1),
    getNotificationPrefs(user.id),
    getUnreadNotifications(),
  ]);

  return (
    <AppShell user={user} active="/notificacoes">
      <NotificationsRealtime />
      <PageHeader
        title="Notificações"
        description="Vendas, mensagens, novos posts e avisos da sua conta."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={SUPPORT_PATH} className={buttonClasses("secondary", "sm")}>
              Falar com o suporte
            </Link>
            {unread > 0 && (
              <form action={markAllNotificationsReadAction}>
                <Button type="submit" variant="secondary" size="sm">
                  Marcar todas como lidas
                </Button>
              </form>
            )}
          </div>
        }
      />
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <section className="min-w-0 flex-1" aria-label="Lista de notificações">
          {items.length === 0 ? (
            <EmptyState
              title="Nada por aqui ainda"
              description="Quando acontecer algo importante (venda, mensagem, novo post), avisamos aqui."
            />
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface-alt">
              <NotificationBatch
                key={items[0]?.id + "-" + unread}
                viewerId={user.id}
                rows={items}
                batch={1}
              />
            </ul>
          )}
        </section>
        <aside className="w-full rounded-lg border border-border bg-surface-alt p-5 lg:w-80">
          <NotificationPrefsForm prefs={prefs} isCreator={user.roles.includes("creator")} />
        </aside>
      </div>
    </AppShell>
  );
}

function NotificationBatch({
  viewerId,
  rows,
  batch,
}: {
  viewerId: string;
  rows: Awaited<ReturnType<typeof getNotifications>>;
  batch: number;
}) {
  const items = rows.slice(0, PAGE_SIZE);
  const last = items.at(-1);
  const position = last && { at: last.createdAt, id: last.id };
  async function load() {
    "use server";
    const user = await requireUser("/notificacoes");
    if (user.id !== viewerId || !position) throw new Error("Sessão alterada");
    const more = await getNotifications(PAGE_SIZE + 1, position);
    return <NotificationBatch viewerId={viewerId} rows={more} batch={batch + 1} />;
  }
  return (
    <>
      {items.map((n) => {
        const Icon = ICONS[n.kind] ?? Bell;
        const isAnnouncement = n.kind === "platform_announcement";
        const rowClass = cn("flex items-start gap-3 px-4 py-3", !n.read && "bg-surface");
        const content = (
          <>
            <Icon
              className={cn("mt-0.5 size-5 shrink-0", n.read ? "text-ink-muted" : "text-accent")}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "type-label",
                  isAnnouncement && "break-words",
                  n.read ? "text-ink-muted" : "font-semibold text-ink",
                )}
              >
                {n.title}
              </p>
              {n.body && (
                <p
                  className={cn(
                    "type-caption text-ink-muted",
                    isAnnouncement ? "mt-1 whitespace-pre-wrap break-words" : "truncate",
                  )}
                >
                  {n.body}
                </p>
              )}
            </div>
            <time dateTime={n.createdAt} className="shrink-0 type-caption text-ink-muted">
              {formatRelative(n.createdAt)}
            </time>
            {!n.read && <span className="sr-only">(não lida)</span>}
          </>
        );
        return (
          <li key={n.id}>
            {isAnnouncement ? (
              <div className={rowClass}>{content}</div>
            ) : (
              <Link href={n.link} className={cn(rowClass, "hover:bg-surface")}>
                {content}
              </Link>
            )}
          </li>
        );
      })}
      {rows.length > PAGE_SIZE && (
        <LoadMore layout="list" automatic={automaticBatch(batch)} load={load} />
      )}
    </>
  );
}
