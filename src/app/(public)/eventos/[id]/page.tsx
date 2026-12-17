import type { Metadata } from "next";
import Link from "next/link";
import { EventBanner } from "@/features/events/EventList";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Alert, Badge, buttonClasses } from "@/components/ui";
import { ReportButton } from "@/features/content/interactions";
import { UUID_RE } from "@/features/content/constants";
import { RsvpForm, ShareEventButton } from "@/features/events/EventControls";
import { eventWebUrl, formatEventDate, isUpcoming } from "@/features/events/model";
import { getSessionUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { isFeatureEnabled } from "@/server/feature-flags";

export const metadata: Metadata = { title: "Evento" };

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id) || !(await isFeatureEnabled("events_enabled"))) notFound();
  const [user, supabase] = await Promise.all([getSessionUser(), createServerSupabase()]);
  const [eventResult, organizerResult] = await Promise.all([
    supabase
      .from("events")
      .select("*")
      .eq("id", id)
      .in("status", ["published", "cancelled"])
      .maybeSingle(),
    supabase.rpc("event_organizer", { p_event_id: id }).maybeSingle(),
  ]);
  const event = eventResult.data;
  const organizer = organizerResult.data;
  if (eventResult.error || organizerResult.error)
    throw new Error("Não foi possível carregar o evento.");
  if (!event || !organizer) notFound();

  const active = user?.status === "active";
  const rsvp = active
    ? await supabase
        .from("event_rsvps")
        .select("event_id")
        .eq("event_id", id)
        .eq("participant_id", user.id)
        .maybeSingle()
    : null;
  const upcoming = isUpcoming(event);
  const onlineUrl = event.online_url && eventWebUrl(event.online_url);
  const ticketUrl = event.ticket_url && eventWebUrl(event.ticket_url);
  const next = encodeURIComponent(`/eventos/${id}`);

  return (
    <AppShell user={user} active="/eventos">
      <article className="mx-auto grid max-w-3xl gap-6">
        <EventBanner event={event} />
        <Link href="/eventos" className="w-fit type-label text-accent-text hover:underline">
          ← Eventos
        </Link>
        <div className="grid gap-4 rounded-lg border border-border bg-surface-alt p-5 sm:p-8">
          <div className="flex flex-wrap gap-2">
            <Badge>{event.modality === "online" ? "Online" : "Presencial"}</Badge>
            <Badge>{event.admission === "paid" ? "Entrada paga" : "Entrada gratuita"}</Badge>
            {event.status === "cancelled" && <Badge tone="danger">Cancelado</Badge>}
            {event.status === "published" && !upcoming && <Badge>Encerrado</Badge>}
          </div>
          <h1 className="type-page-title break-words text-ink">{event.title}</h1>
          <p className="type-body text-ink-muted">
            Organizado por {organizer.display_name || `@${organizer.handle}`}
            {organizer.display_name && ` (@${organizer.handle})`}
          </p>
          <time dateTime={event.starts_at} className="type-label text-accent-text">
            {formatEventDate(event)} · {event.time_zone}
          </time>
          {event.modality === "in_person" && (
            <p className="type-body break-words text-ink">
              {event.venue} · {event.city}
            </p>
          )}
          <p className="type-body whitespace-pre-wrap break-words text-ink">{event.description}</p>
          {event.status === "cancelled" && (
            <Alert tone="error">
              O organizador cancelou este evento. As confirmações foram encerradas.
            </Alert>
          )}
        </div>
        <div className="grid justify-items-start gap-4">
          {upcoming && onlineUrl && (
            <a
              href={onlineUrl}
              rel="noopener noreferrer"
              target="_blank"
              className="type-label text-accent-text underline"
            >
              Abrir link do evento
            </a>
          )}
          {upcoming && event.admission === "paid" && (
            <>
              {ticketUrl && (
                <a
                  href={ticketUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                  className={buttonClasses("secondary", "md")}
                >
                  Comprar ingresso no site externo
                </a>
              )}
              <p className="type-body text-ink-muted">
                Confirmar presença não reserva nem compra ingresso.
              </p>
            </>
          )}
          {rsvp?.error && <Alert tone="error">Não foi possível consultar sua confirmação.</Alert>}
          {!rsvp?.error && active && (upcoming || (rsvp?.data && event.status === "published")) && (
            <RsvpForm key={String(Boolean(rsvp?.data))} id={id} confirmed={Boolean(rsvp?.data)} />
          )}
          {!user && upcoming && (
            <Link href={`/entrar?next=${next}`} className={buttonClasses("primary", "md")}>
              Entre para confirmar presença
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <ShareEventButton />
          {active && (
            <ReportButton targetType="event" targetId={id} loggedIn label="Denunciar evento" />
          )}
        </div>
      </article>
    </AppShell>
  );
}
