import type { Database } from "@/types/database";

export type Event = Database["public"]["Tables"]["events"]["Row"];

export const BANNER_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const BANNER_LIMIT = 3 * 1024 * 1024;
export const bannerPath = (owner: string, id: string) => `${owner}/${id}.webp`;
export const bannerUrl = (event: Event) =>
  event.banner_id ? `/api/eventos/banner/${event.organizer_id}/${event.banner_id}` : null;

export const EVENT_MODALITIES = { in_person: "Presencial", online: "Online" } as const;
export const EVENT_ADMISSIONS = { free: "Gratuita", paid: "Paga" } as const;

export function isUpcoming(event: Pick<Event, "status" | "starts_at">) {
  return event.status === "published" && Date.parse(event.starts_at) > Date.now();
}

export function eventStatus(event: Event) {
  if (event.status === "removed") return "Retirado pela moderação";
  if (event.status === "cancelled") return "Cancelado";
  return isUpcoming(event) ? "Publicado" : "Encerrado";
}

export function formatEventDate(event: Event) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: event.time_zone,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "shortOffset",
  }).format(new Date(event.starts_at));
}

export function eventLocalStart(event: Event) {
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: event.time_zone,
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(new Date(event.starts_at));
  return local.replace(" ", "T");
}

export function eventWebUrl(value: string) {
  if (!/^https?:\/\/[^\s\\]+$/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.username || url.password ? null : url.href;
  } catch {
    return null;
  }
}
