import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Alert, EmptyState, PageHeader, buttonClasses } from "@/components/ui";
import { EventList, EventPaging, EVENTS_PAGE_SIZE, pageNumber } from "@/features/events/EventList";
import { requireUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { isFeatureEnabled } from "@/server/feature-flags";

const PATH = "/eventos/minha-agenda";
export const metadata: Metadata = { title: "Minha agenda" };

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ pagina?: string | string[] }>;
}) {
  if (!(await isFeatureEnabled("events_enabled"))) notFound();
  const [user, supabase, params] = await Promise.all([
    requireUser(PATH),
    createServerSupabase(),
    searchParams,
  ]);
  const page = pageNumber(params.pagina);
  const start = (page - 1) * EVENTS_PAGE_SIZE;
  const { data, error } = await supabase
    .from("events")
    .select("*, event_rsvps!inner(participant_id)")
    .eq("event_rsvps.participant_id", user.id)
    .order("starts_at")
    .order("id")
    .range(start, start + EVENTS_PAGE_SIZE);
  const events = data ?? [];

  return (
    <AppShell user={user} active="/eventos">
      <PageHeader
        title="Minha agenda"
        actions={
          <Link href="/eventos" className={buttonClasses("secondary", "md")}>
            Explorar eventos
          </Link>
        }
      />
      <div className="grid gap-6">
        {error ? (
          <Alert tone="error">Não foi possível carregar sua agenda.</Alert>
        ) : (
          <>
            {events.length > 0 ? (
              <EventList events={events.slice(0, EVENTS_PAGE_SIZE)} />
            ) : (
              <EmptyState
                title="Sua agenda está vazia"
                description="Confirme presença em um evento para encontrá-lo aqui."
              />
            )}
            <EventPaging path={PATH} page={page} hasMore={events.length > EVENTS_PAGE_SIZE} />
          </>
        )}
      </div>
    </AppShell>
  );
}
