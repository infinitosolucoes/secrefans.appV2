"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole, requireUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { featureBlockedMessage } from "@/server/feature-flags";
import type { Database } from "@/types/database";
import { eventWebUrl } from "./model";

const STUDIO = "/estudio/eventos";

type SaveEventArgs = Database["public"]["Functions"]["save_event"]["Args"];
type NullableEventArgs = "p_event_id" | "p_city" | "p_venue" | "p_online_url" | "p_ticket_url";

export type EventActionState = {
  message: string;
  values?: Record<string, string>;
};

const eventSchema = z.object({
  title: z.string().trim().min(1, "Informe o título.").max(120),
  description: z.string().trim().min(1, "Informe a descrição.").max(3000),
  localStart: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Informe a data e a hora."),
  timeZone: z.string().trim().min(1, "Informe o fuso horário.").max(100),
  modality: z.enum(["in_person", "online"]),
  city: z.string().trim().max(100).default(""),
  venue: z.string().trim().max(240).default(""),
  onlineUrl: z.string().trim().max(2048).default(""),
  admission: z.enum(["free", "paid"]),
  ticketUrl: z.string().trim().max(2048).default(""),
});

function refreshEvent(id: string) {
  revalidatePath("/eventos");
  revalidatePath(`/eventos/${id}`);
  revalidatePath("/eventos/minha-agenda");
  revalidatePath(STUDIO);
}

export async function saveEvent(
  id: string | null,
  _: EventActionState | null,
  form: FormData,
): Promise<EventActionState> {
  await requireRole(["creator"], STUDIO);
  const blocked = await featureBlockedMessage("events_enabled");
  const values = Object.fromEntries(
    [...form.entries()]
      .filter(([key]) => Object.hasOwn(eventSchema.shape, key))
      .map(([key, value]) => [key, String(value)]),
  );
  if (blocked) return { message: blocked, values };
  if (id && !z.uuid().safeParse(id).success) return { message: "Evento inválido.", values };
  const parsed = eventSchema.safeParse(values);
  if (!parsed.success)
    return { message: parsed.error.issues[0]?.message ?? "Revise os dados do evento.", values };
  const event = parsed.data;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: event.timeZone });
  } catch {
    return { message: "Informe um fuso horário válido, como America/Sao_Paulo.", values };
  }
  const inPerson = event.modality === "in_person";
  const onlineUrl = inPerson ? null : eventWebUrl(event.onlineUrl);
  const ticketUrl = event.admission === "paid" ? eventWebUrl(event.ticketUrl) : null;
  if (inPerson && (!event.city || !event.venue)) {
    return { message: "Informe a cidade e o local do evento presencial.", values };
  }
  if (!inPerson && !onlineUrl) {
    return { message: "Informe um link válido para o evento online.", values };
  }
  if (event.admission === "paid" && !ticketUrl) {
    return { message: "Informe um link externo válido para os ingressos.", values };
  }

  const supabase = await createServerSupabase();
  const args = {
    p_event_id: id,
    p_title: event.title,
    p_description: event.description,
    p_local_start: event.localStart,
    p_time_zone: event.timeZone,
    p_modality: event.modality,
    p_city: inPerson ? event.city : null,
    p_venue: inPerson ? event.venue : null,
    p_online_url: onlineUrl,
    p_admission: event.admission,
    p_ticket_url: ticketUrl,
  } satisfies Omit<SaveEventArgs, NullableEventArgs> & Record<NullableEventArgs, string | null>;

  // O gerador não representa a nulabilidade dos parâmetros de funções PostgreSQL.
  const { data, error } = await supabase.rpc("save_event", args as SaveEventArgs);
  if (error || !data) {
    if (error?.code === "22023" || error?.code === "22008" || error?.code === "22007") {
      return { message: "Informe uma data futura e um horário válido no fuso escolhido.", values };
    }
    if (error?.code === "42501") {
      return {
        message: "A publicação exige uma conta ativa de criador com identidade aprovada.",
        values,
      };
    }
    if (error?.code === "P0002") return { message: "Evento indisponível para edição.", values };
    return { message: "Não foi possível salvar o evento. Tente novamente.", values };
  }
  refreshEvent(data);
  redirect(`${STUDIO}?evento=${data}`);
}

export async function cancelEvent(id: string): Promise<EventActionState | null> {
  await requireRole(["creator"], STUDIO);
  const blocked = await featureBlockedMessage("events_enabled");
  if (blocked) return { message: blocked };
  if (!z.uuid().safeParse(id).success) return { message: "Evento inválido." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("cancel_event", { p_event_id: id });
  if (error || !data) return { message: "Evento indisponível para cancelamento." };
  refreshEvent(id);
  return null;
}

export async function setEventRsvp(
  id: string,
  confirmed: boolean,
): Promise<EventActionState | null> {
  if (!z.uuid().safeParse(id).success) return { message: "Evento inválido." };
  await requireUser(`/eventos/${id}`);
  const blocked = await featureBlockedMessage("events_enabled");
  if (blocked) return { message: blocked };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("set_event_rsvp", {
    p_event_id: id,
    p_confirmed: confirmed,
  });
  if (error) {
    return {
      message:
        error.code === "P0002"
          ? "As confirmações foram encerradas."
          : "Não foi possível atualizar sua presença. Tente novamente.",
    };
  }
  refreshEvent(id);
  return null;
}
