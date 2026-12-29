import { z } from "zod";
import { SUPPORT_INBOX_PATH } from "./constants";

export const inboxFilters = {
  todas: "Todas",
  sofia: "Respondidas pela Sofia",
  equipe: "Encaminhadas à equipe",
  pendentes: "Aguardando resposta",
} as const;
export type InboxFilter = keyof typeof inboxFilters;
export function inboxFilter(value?: string): InboxFilter {
  return value && Object.hasOwn(inboxFilters, value) ? (value as InboxFilter) : "todas";
}

export function inboxUrl(filter: InboxFilter, listPage = 1, userId?: string, messagePage = 1) {
  const query = new URLSearchParams();
  if (filter !== "todas") query.set("filtro", filter);
  if (userId) {
    query.set("conversa", userId);
    if (listPage > 1) query.set("lista", String(listPage));
  }
  const page = userId ? messagePage : listPage;
  if (page > 1) query.set("pagina", String(page));
  return SUPPORT_INBOX_PATH + (query.size ? "?" + query.toString() : "");
}

export function routeLabel(route: string | null) {
  switch (route) {
    case "direct":
      return "Atendimento humano solicitado";
    case "followup":
      return "Encaminhada após resposta da Sofia";
    case "triage":
      return "Encaminhada pela triagem da Sofia";
    case "unresolved":
      return "Sofia sem resposta validada";
    default:
      return null;
  }
}

export const inboxSchema = z.object({
  todas: z.number(),
  sofia: z.number(),
  equipe: z.number(),
  pendentes: z.number(),
  items: z.array(
    z.object({
      user_id: z.string().uuid(),
      handle: z.string(),
      display_name: z.string().nullable(),
      awaiting_reply: z.boolean(),
      updated_at: z.string(),
      event_at: z.string(),
      from_staff: z.boolean(),
      from_sofia: z.boolean(),
      support_route: z.string().nullable(),
      preview: z.string(),
      message_page: z.number().int().positive(),
    }),
  ),
});
