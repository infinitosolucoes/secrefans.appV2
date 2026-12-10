"use client";

import { useActionState, useState } from "react";
import { Alert, Button, Field, Label, SelectField, Textarea } from "@/components/ui";
import { cancelEvent, saveEvent, setEventRsvp } from "./actions";
import { EVENT_ADMISSIONS, EVENT_MODALITIES, eventLocalStart, type Event } from "./model";

export function EventForm({ event }: { event?: Event }) {
  const [state, action, pending] = useActionState(saveEvent.bind(null, event?.id ?? null), null);
  const [modality, setModality] = useState(event?.modality ?? "in_person");
  const [admission, setAdmission] = useState(event?.admission ?? "free");
  const values = state?.values;

  return (
    <form action={action} className="grid gap-4 rounded-lg border border-border bg-surface-alt p-5">
      {state && <Alert tone="error">{state.message}</Alert>}
      <fieldset key={JSON.stringify(values)} disabled={pending} className="grid min-w-0 gap-4">
        <Field
          name="title"
          label="Título"
          required
          maxLength={120}
          defaultValue={values?.title ?? event?.title}
        />
        <div>
          <Label htmlFor="event-description">Descrição</Label>
          <Textarea
            id="event-description"
            name="description"
            required
            maxLength={3000}
            defaultValue={values?.description ?? event?.description}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            name="localStart"
            label="Data e hora de início"
            type="datetime-local"
            required
            defaultValue={values?.localStart ?? (event ? eventLocalStart(event) : undefined)}
          />
          <Field
            name="timeZone"
            label="Fuso horário"
            list="event-time-zones"
            required
            maxLength={100}
            defaultValue={values?.timeZone ?? event?.time_zone ?? "America/Sao_Paulo"}
          />
          <datalist id="event-time-zones">
            {[
              "America/Sao_Paulo",
              "America/Manaus",
              "America/Rio_Branco",
              "America/Noronha",
              "Europe/Lisbon",
              "UTC",
            ].map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
          <SelectField
            name="modality"
            label="Modalidade"
            value={modality}
            onChange={(e) => setModality(e.target.value)}
          >
            {Object.entries(EVENT_MODALITIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <SelectField
            name="admission"
            label="Tipo de entrada"
            value={admission}
            onChange={(e) => setAdmission(e.target.value)}
          >
            {Object.entries(EVENT_ADMISSIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div hidden={modality !== "in_person"}>
            <Field
              name="city"
              label="Cidade"
              required={modality === "in_person"}
              disabled={modality !== "in_person"}
              maxLength={100}
              defaultValue={values?.city ?? event?.city ?? ""}
            />
          </div>
          <div hidden={modality !== "in_person"}>
            <Field
              name="venue"
              label="Local ou endereço"
              required={modality === "in_person"}
              disabled={modality !== "in_person"}
              maxLength={240}
              defaultValue={values?.venue ?? event?.venue ?? ""}
            />
          </div>
          <div hidden={modality !== "online"} className="sm:col-span-2">
            <Field
              name="onlineUrl"
              label="Link do evento online"
              type="url"
              required={modality === "online"}
              disabled={modality !== "online"}
              maxLength={2048}
              defaultValue={values?.onlineUrl ?? event?.online_url ?? ""}
            />
          </div>
          <div hidden={admission !== "paid"} className="sm:col-span-2">
            <Field
              name="ticketUrl"
              label="Link externo de ingressos"
              type="url"
              required={admission === "paid"}
              disabled={admission !== "paid"}
              maxLength={2048}
              defaultValue={values?.ticketUrl ?? event?.ticket_url ?? ""}
            />
          </div>
        </div>
      </fieldset>
      <div>
        <Button type="submit" loading={pending}>
          {event ? "Salvar alterações" : "Publicar evento"}
        </Button>
      </div>
    </form>
  );
}

export function CancelEventForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(cancelEvent.bind(null, id), null);
  return (
    <details className="rounded-lg border border-border p-4">
      <summary className="cursor-pointer type-label text-danger">Cancelar evento</summary>
      <form action={action} className="mt-3 grid justify-items-start gap-3">
        {state && <Alert tone="error">{state.message}</Alert>}
        <p className="type-body text-ink-muted">
          O evento sairá do catálogo e aparecerá como cancelado na agenda dos participantes.
        </p>
        <Button type="submit" variant="danger" loading={pending}>
          Confirmar cancelamento do evento
        </Button>
      </form>
    </details>
  );
}

export function RsvpForm({ id, confirmed }: { id: string; confirmed: boolean }) {
  const [state, action, pending] = useActionState(setEventRsvp.bind(null, id, !confirmed), null);
  return (
    <form action={action} className="grid justify-items-start gap-2">
      {state && <Alert tone="error">{state.message}</Alert>}
      {confirmed && (
        <p role="status" className="type-label text-ink">
          Presença confirmada
        </p>
      )}
      <Button type="submit" variant={confirmed ? "secondary" : "primary"} loading={pending}>
        {confirmed ? "Desfazer confirmação" : "Confirmar presença"}
      </Button>
    </form>
  );
}

export function ShareEventButton() {
  const [message, setMessage] = useState("");
  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Link copiado.");
    } catch {
      setMessage("Copie o link na barra de endereços.");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="secondary" onClick={share}>
        Copiar link
      </Button>
      <span role="status" className="type-caption text-ink-muted">
        {message}
      </span>
    </div>
  );
}
