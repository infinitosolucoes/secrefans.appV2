import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Alert, Badge, EmptyState, PageHeader, buttonClasses } from "@/components/ui";
import { UUID_RE } from "@/features/content/constants";
import { CancelEventForm, EventForm } from "@/features/events/EventControls";
import { EventList, EventPaging, EVENTS_PAGE_SIZE, pageNumber } from "@/features/events/EventList";
import { eventStatus, formatEventDate, isUpcoming } from "@/features/events/model";
import { requireRole } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { isFeatureEnabled } from "@/server/feature-flags";

const PATH = "/estudio/eventos";
export const metadata: Metadata = { title: "Eventos · Estúdio" };

export default async function StudioEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ evento?: string | string[]; novo?: string; pagina?: string | string[] }>;
}) {
  if (!(await isFeatureEnabled("events_enabled"))) notFound();
  const [user, supabase, params] = await Promise.all([
    requireRole(["creator"], PATH),
    createServerSupabase(),
    searchParams,
  ]);
  const access = await supabase.rpc("can_manage_events");
  if (!access.data) {
    return (
      <AppShell user={user} active={PATH}>
        <PageHeader title="Eventos" />
        <Alert tone={access.error ? "error" : "info"}>
          {access.error
            ? "Não foi possível consultar sua permissão."
            : "A publicação de eventos exige identidade aprovada."}
        </Alert>
        {!access.error && (
          <Link
            href="/estudio/verificacao"
            className="mt-4 inline-block type-label text-accent-text hover:underline"
          >
            Verificar identidade
          </Link>
        )}
      </AppShell>
    );
  }
  const eventId = params.evento;
  const page = pageNumber(params.pagina);
  const start = (page - 1) * EVENTS_PAGE_SIZE;
  const actions = (
    <div className="flex flex-wrap gap-2">
      <Link
        href={eventId || params.novo === "1" ? PATH : "/eventos"}
        className={buttonClasses("secondary", "md")}
      >
        {eventId || params.novo === "1" ? "Meus eventos" : "Ver catálogo"}
      </Link>
      {!eventId && params.novo !== "1" && (
        <Link href={`${PATH}?novo=1`} className={buttonClasses("primary", "md")}>
          Novo evento
        </Link>
      )}
    </div>
  );

  if (eventId !== undefined) {
    if (typeof eventId !== "string" || !UUID_RE.test(eventId)) notFound();
    const [eventResult, attendees] = await Promise.all([
      supabase
        .from("events")
        .select("*")
        .eq("id", eventId)
        .eq("organizer_id", user.id)
        .maybeSingle(),
      supabase
        .rpc("event_attendees", { p_event_id: eventId })
        .range(start, start + EVENTS_PAGE_SIZE),
    ]);
    if (eventResult.error) throw new Error("Não foi possível carregar o evento.");
    const event = eventResult.data;
    if (!event) notFound();
    const people = attendees.data ?? [];

    return (
      <AppShell user={user} active={PATH}>
        <PageHeader title={event.title} actions={actions} />
        <div className="grid max-w-3xl gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <Badge>{eventStatus(event)}</Badge>
            <time dateTime={event.starts_at} className="type-label text-ink-muted">
              {formatEventDate(event)}
            </time>
            {event.status !== "removed" && (
              <Link
                href={`/eventos/${event.id}`}
                className="type-label text-accent-text hover:underline"
              >
                Abrir página pública
              </Link>
            )}
          </div>
          {isUpcoming(event) && (
            <EventForm key={`${event.id}:${JSON.stringify(event)}`} event={event} />
          )}
          {event.status !== "removed" && (
            <section
              aria-labelledby="event-attendees"
              className="grid gap-3 rounded-lg border border-border p-5"
            >
              <h2 id="event-attendees" className="type-feature-title text-ink">
                {event.status === "cancelled"
                  ? "Presenças antes do cancelamento"
                  : "Participantes confirmados"}
              </h2>
              {attendees.error ? (
                <Alert tone="error">Não foi possível carregar os participantes.</Alert>
              ) : (
                <>
                  {people.length ? (
                    <ul className="grid gap-2">
                      {people.slice(0, EVENTS_PAGE_SIZE).map((person) => (
                        <li className="type-body text-ink" key={person.handle}>
                          {person.display_name && `${person.display_name} · `}@{person.handle}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="type-body text-ink-muted">Nenhuma confirmação nesta página.</p>
                  )}
                  <EventPaging
                    path={PATH}
                    page={page}
                    hasMore={people.length > EVENTS_PAGE_SIZE}
                    params={{ evento: eventId }}
                  />
                </>
              )}
            </section>
          )}
          {isUpcoming(event) && <CancelEventForm id={event.id} />}
        </div>
      </AppShell>
    );
  }

  if (params.novo === "1") {
    return (
      <AppShell user={user} active={PATH}>
        <PageHeader title="Novo evento" description="A divulgação é gratuita." actions={actions} />
        <div className="max-w-3xl">
          <EventForm />
        </div>
      </AppShell>
    );
  }

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("organizer_id", user.id)
    .order("starts_at", { ascending: false })
    .order("id")
    .range(start, start + EVENTS_PAGE_SIZE);
  const events = data ?? [];
  return (
    <AppShell user={user} active={PATH}>
      <PageHeader title="Meus eventos" actions={actions} />
      <div className="grid gap-6">
        {error ? (
          <Alert tone="error">Não foi possível carregar seus eventos.</Alert>
        ) : (
          <>
            {events.length > 0 ? (
              <EventList events={events.slice(0, EVENTS_PAGE_SIZE)} studio />
            ) : (
              <EmptyState
                title="Nenhum evento publicado"
                description="Use Novo evento para divulgar seu primeiro evento."
              />
            )}
            <EventPaging path={PATH} page={page} hasMore={events.length > EVENTS_PAGE_SIZE} />
          </>
        )}
      </div>
    </AppShell>
  );
}
