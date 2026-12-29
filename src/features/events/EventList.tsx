import { ProgressiveItems } from "@/components/ui/LoadMore";
import Link from "next/link";
import Image from "next/image";
import { Badge, buttonClasses } from "@/components/ui";
import { bannerUrl, eventStatus, formatEventDate, isUpcoming, type Event } from "./model";

export function EventBanner({ event }: { event: Event }) {
  const src = bannerUrl(event);
  return src ? (
    <Image
      unoptimized
      src={src}
      width={1600}
      height={900}
      alt={`Banner de ${event.title}`}
      className="aspect-video w-full rounded-md bg-surface object-contain"
    />
  ) : null;
}

export function EventList({ events, studio = false }: { events: Event[]; studio?: boolean }) {
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      <ProgressiveItems layout="list" key={events[0]?.id}>
        {events.map((event) => (
          <li
            key={event.id}
            className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface-alt p-5"
          >
            <EventBanner event={event} />
            <time dateTime={event.starts_at} className="type-label text-accent-text">
              {formatEventDate(event)}
            </time>
            <h2 className="type-feature-title break-words text-ink">
              <Link
                href={studio ? `/estudio/eventos?evento=${event.id}` : `/eventos/${event.id}`}
                className="hover:underline"
              >
                {event.title}
              </Link>
            </h2>
            <p className="type-body break-words text-ink-muted">
              {event.modality === "online" ? "Online" : `${event.venue} · ${event.city}`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge>{event.admission === "paid" ? "Entrada paga" : "Entrada gratuita"}</Badge>
              {(!isUpcoming(event) || studio) && <Badge>{eventStatus(event)}</Badge>}
            </div>
          </li>
        ))}
      </ProgressiveItems>
    </ul>
  );
}

export const EVENTS_PAGE_SIZE = 24;

export function pageNumber(raw: string | string[] | undefined) {
  const value = typeof raw === "string" ? Number(raw) : 1;
  return Number.isInteger(value) && value >= 1 && value <= 10000 ? value : 1;
}

export function EventPaging({
  path,
  page,
  hasMore,
  params = {},
}: {
  path: string;
  page: number;
  hasMore: boolean;
  params?: Record<string, string>;
}) {
  const href = (next: number) =>
    `${path}?${new URLSearchParams({ ...params, pagina: String(next) })}`;
  if (page === 1 && !hasMore) return null;
  return (
    <nav aria-label="Paginação de eventos" className="flex flex-wrap items-center gap-3">
      {page > 1 && (
        <Link className={buttonClasses("secondary", "sm")} href={href(page - 1)}>
          Anterior
        </Link>
      )}
      <span className="type-caption text-ink-muted">Página {page}</span>
      {hasMore && page < 10000 && (
        <Link className={buttonClasses("secondary", "sm")} href={href(page + 1)}>
          Próxima
        </Link>
      )}
    </nav>
  );
}
