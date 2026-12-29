"use client";

import Image from "next/image";
import { SITE_ORIGIN } from "@/lib/seo";
import { useActionState, useEffect, useRef, useState } from "react";
import { BANNER_LIMIT, BANNER_TYPES, bannerUrl } from "./model";
import { Alert, Button, Field, Label, SelectField, Textarea } from "@/components/ui";
import { cancelEvent, saveEvent, setEventRsvp } from "./actions";
import { EVENT_ADMISSIONS, EVENT_MODALITIES, eventLocalStart, type Event } from "./model";

export function EventForm({ event }: { event?: Event }) {
  const [state, action, pending] = useActionState(saveEvent.bind(null, event?.id ?? null), null);
  const [modality, setModality] = useState(event?.modality ?? "in_person");
  const [admission, setAdmission] = useState(event?.admission ?? "free");
  const values = state?.values;
  const picker = useRef<HTMLInputElement>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    if (!banner) return;
    const url = URL.createObjectURL(banner);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [banner]);
  const src = banner ? preview : event && !removed ? bannerUrl(event) : null;

  return (
    <form
      action={(form) => {
        if (banner) form.set("banner", banner);
        else if (removed) form.set("removeBanner", "1");
        action(form);
      }}
      className="grid gap-4 rounded-lg border border-border bg-surface-alt p-5"
    >
      {state && <Alert tone="error">{state.message}</Alert>}
      <fieldset key={JSON.stringify(values)} disabled={pending} className="grid min-w-0 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="event-banner">Banner do evento (opcional)</Label>
          <div className="grid justify-items-center gap-3 rounded-lg border border-dashed border-border bg-surface p-4">
            {src && (
              <Image
                unoptimized
                src={src}
                width={1600}
                height={900}
                alt="Prévia do banner"
                className="aspect-video w-full rounded-md object-contain"
              />
            )}
            <input
              ref={picker}
              hidden
              type="file"
              id="event-banner"
              accept={BANNER_TYPES.join(",")}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (!file.size || file.size > BANNER_LIMIT || !BANNER_TYPES.includes(file.type)) {
                  setWarning("Selecione um JPG, PNG ou WebP de até 3 MB.");
                  return;
                }
                setWarning("");
                setRemoved(false);
                setBanner(file);
              }}
            />
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="secondary" onClick={() => picker.current?.click()}>
                {src ? "Trocar banner" : "Enviar banner"}
              </Button>
              {src && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setBanner(null);
                    setRemoved(!!event?.banner_id);
                    setWarning("");
                  }}
                >
                  Remover banner
                </Button>
              )}
            </div>
            <p className="type-caption text-center text-ink-muted">
              JPG, PNG ou WebP até 3 MB. Recomendado 1600 × 900 px.
            </p>
            {warning && <Alert tone="error">{warning}</Alert>}
          </div>
        </div>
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
      const { pathname, search, hash } = window.location;
      await navigator.clipboard.writeText(`${SITE_ORIGIN}${pathname}${search}${hash}`);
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
