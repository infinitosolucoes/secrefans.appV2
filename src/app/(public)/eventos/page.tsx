import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Placement } from "@/features/ads/Placement";
import { AppShell } from "@/components/layout/AppShell";
import {
  Alert,
  Button,
  EmptyState,
  Field,
  PageHeader,
  SelectField,
  buttonClasses,
} from "@/components/ui";
import { EventList, EventPaging, EVENTS_PAGE_SIZE, pageNumber } from "@/features/events/EventList";
import { EVENT_ADMISSIONS, EVENT_MODALITIES } from "@/features/events/model";
import { getSessionUser } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { isFeatureEnabled } from "@/server/feature-flags";

export const metadata: Metadata = { title: "Eventos" };

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await isFeatureEnabled("events_enabled"))) notFound();
  const [user, supabase, params] = await Promise.all([
    getSessionUser(),
    createServerSupabase(),
    searchParams,
  ]);
  const page = pageNumber(params.pagina);
  const start = (page - 1) * EVENTS_PAGE_SIZE;
  const period = params.periodo === "7" || params.periodo === "30" ? params.periodo : "";
  const city = typeof params.cidade === "string" ? params.cidade.trim().slice(0, 100) : "";
  const modality =
    params.modalidade === "in_person" || params.modalidade === "online" ? params.modalidade : "";
  const admission = params.entrada === "free" || params.entrada === "paid" ? params.entrada : "";
  const now = new Date();
  let query = supabase
    .from("events")
    .select("*")
    .eq("status", "published")
    .gt("starts_at", now.toISOString())
    .order("starts_at")
    .order("id");
  if (period)
    query = query.lte(
      "starts_at",
      new Date(now.getTime() + Number(period) * 86400000).toISOString(),
    );
  if (city) query = query.ilike("city", `%${city.replace(/[\\%_]/g, "\\$&")}%`);
  if (modality) query = query.eq("modality", modality);
  if (admission) query = query.eq("admission", admission);
  const { data, error } = await query.range(start, start + EVENTS_PAGE_SIZE);
  const events = data ?? [];
  const filters = { periodo: period, cidade: city, modalidade: modality, entrada: admission };

  return (
    <AppShell user={user} active="/eventos">
      <Placement slot="event"/>
      <PageHeader
        title="Eventos"
        description="O cadastro de eventos é gratuito nesta primeira fase. O organizador define se a entrada é paga ou gratuita."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/eventos/minha-agenda" className={buttonClasses("secondary", "md")}>
              Minha agenda
            </Link>
            {user?.roles.includes("creator") && (
              <Link href="/estudio/eventos" className={buttonClasses("primary", "md")}>
                Gerenciar eventos
              </Link>
            )}
          </div>
        }
      />
      <div className="grid gap-6">
        <form
          action="/eventos"
          className="grid items-end gap-3 rounded-lg border border-border p-4 sm:grid-cols-2 @[56rem]/page:grid-cols-[minmax(0,1fr)_1fr_1fr_1fr_auto]"
        >
          <SelectField name="periodo" label="Período" defaultValue={period}>
            <option value="">Todos os próximos</option>
            <option value="7">Próximos 7 dias</option>
            <option value="30">Próximos 30 dias</option>
          </SelectField>
          <Field name="cidade" label="Cidade" maxLength={100} defaultValue={city} />
          <SelectField name="modalidade" label="Modalidade" defaultValue={modality}>
            <option value="">Todas</option>
            {Object.entries(EVENT_MODALITIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <SelectField name="entrada" label="Tipo de entrada" defaultValue={admission}>
            <option value="">Todos os tipos</option>
            {Object.entries(EVENT_ADMISSIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <Button type="submit">Filtrar</Button>
        </form>
        {error ? (
          <Alert tone="error">Não foi possível carregar os eventos.</Alert>
        ) : (
          <>
            {events.length > 0 ? (
              <EventList events={events.slice(0, EVENTS_PAGE_SIZE)} />
            ) : (
              <EmptyState
                title="Nenhum evento encontrado"
                description="Altere os filtros ou volte em outro momento."
              />
            )}
            <EventPaging
              path="/eventos"
              page={page}
              hasMore={events.length > EVENTS_PAGE_SIZE}
              params={filters}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
