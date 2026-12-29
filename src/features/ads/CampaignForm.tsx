"use client";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui";
import { durations, regions, categories, money, today, end, type Rate } from "./model";
import { Field, Options, Hidden, Select, panel, row, title, Photo } from "./ui";
import { manage } from "./actions";
export type Reservation = { slot: string; starts: string; days: number };
export function CampaignForm({
  rates,
  bookings,
  discount = 0,
  initial,
  free,
  simulate = false,
}: {
  rates: Rate[];
  bookings: Reservation[];
  discount?: number;
  initial?: { title: string; url: string; slot: string };
  free: boolean;
  simulate?: boolean;
}) {
  const slots = rates.filter((r) => !r.products && r.enabled);
  const [slot, select] = useState(initial?.slot || "shopping"),
    [days, period] = useState(7),
    [start, date] = useState(today()),
    [text, write] = useState(initial?.title || ""),
    [img, show] = useState(""),
    [mobile, toggle] = useState(false);
  const rate = slots.find((s) => s.id === slot) ?? slots[0];
  if (!rate) return <p>Sem espaços disponíveis no momento.</p>;
  const count = (d: string) =>
    bookings.filter((b) => b.slot === rate.id && b.starts <= d && end(b.starts, b.days) > d).length;
  const calendar = Array.from({ length: Math.max(7, days) }, (_, i) => end(start || today(), i));
  const full = calendar.slice(0, days).some((d) => count(d) >= rate.capacity);
  return (
    <form
      action={simulate ? undefined : manage}
      onSubmit={(e) => {
        if (simulate) e.preventDefault();
      }}
      className={panel}
    >
      <Hidden op="campaign" />
      <h2 className={title}>
        {simulate ? (free ? "Consulte as vagas" : "Simule seu investimento") : "Criar campanha"}
      </h2>
      <div className="grid gap-4 @[44rem]/page:grid-cols-3">
        <Select label="Espaço" name="slot" value={rate.id} onChange={select}>
          {slots.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
        <Select label="Duração" name="days" value="7" onChange={(s) => period(+s)}>
          {durations.map((d) => (
            <option key={d} value={d}>
              {d === 1 ? "Oferta relâmpago · 1 dia" : d + " dias"}
            </option>
          ))}
        </Select>
        <Field
          label="Início"
          name="starts"
          type="date"
          min={today()}
          defaultValue={start}
          onChange={(e) => date(e.target.value)}
        />
      </div>
      <p className="text-sm">Vagas disponíveis por dia · horário de Brasília</p>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-7">
        {calendar.map((d, i) => (
          <div
            key={d}
            className={
              "rounded-lg p-2 text-center text-xs " +
              (i >= days ? "opacity-50 " : "") +
              (count(d) >= rate.capacity ? "bg-danger/20" : "bg-accent/10")
            }
          >
            {d.slice(5).split("-").reverse().join("/")}
            <strong className="block">{Math.max(0, rate.capacity - count(d))} vagas</strong>
          </div>
        ))}
      </div>
      <p className={title}>
        {free
          ? "Anúncio gratuito"
          : money(Math.round((rate.prices[durations.indexOf(days)]! * (100 - discount)) / 100))}
      </p>
      {full && <p role="alert">Período lotado. Escolha outra data.</p>}
      {simulate ? (
        <Link href="/criar-conta?perfil=empresa" className={buttonClasses("primary", "md")}>
          Cadastrar minha marca
        </Link>
      ) : (
        <>
          <p>
            {free
              ? "Após a aprovação, reserve sua vaga em Campanhas antes do início do anúncio."
              : "Preço antes dos créditos. A reserva vale por 30 minutos no checkout, após aprovação."}{" "}
            A campanha termina à meia-noite após o último dia, inclusive em caso de pausa.
          </p>
          <Select
            name="season"
            label="Sugestão de campanha"
            onChange={(s) => {
              if (s) write(s);
            }}
          >
            <option value="">Personalizada</option>
            <Options
              items={[
                "Dia dos Namorados",
                "Black Friday",
                "Semana do Prazer",
                "Lançamento de marca",
              ]}
            />
          </Select>
          <Field
            label="Título A"
            maxLength={100}
            name="title"
            value={text}
            onChange={(e) => write(e.target.value)}
          />
          <Field
            label="Título B · opcional para teste A/B"
            maxLength={100}
            name="alternate"
            required={false}
          />
          <Field label="Destino HTTPS" type="url" name="url" defaultValue={initial?.url} />
          <Field
            label="Imagem · até 900 KB"
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={false}
            onChange={(e) => {
              if (img) URL.revokeObjectURL(img);
              show(e.target.files?.[0] ? URL.createObjectURL(e.target.files[0]) : "");
            }}
          />
          <div className="grid gap-3 @[44rem]/page:grid-cols-3">
            <Select label="Estado" name="region">
              <option value="">Brasil</option>
              <Options items={regions} />
            </Select>
            <Select label="Dispositivo" name="device">
              <option value="">Todos</option>
              <option value="mobile">Celular</option>
              <option value="desktop">Computador</option>
            </Select>
            {["shopping", "store", "product", "coupon"].includes(rate.id) && (
              <Select label="Categoria da página" name="context">
                <option value="">Todas</option>
                <Options items={categories} />
              </Select>
            )}
            <Field
              label="Hora inicial"
              name="hour_from"
              type="number"
              min={0}
              max={23}
              defaultValue={0}
            />
            <Field
              label="Hora final"
              name="hour_to"
              type="number"
              min={1}
              max={24}
              defaultValue={24}
            />
          </div>
          <div className={row}>
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d, i) => (
              <label key={d}>
                <input type="checkbox" name="weekdays" value={i} defaultChecked /> {d}
              </label>
            ))}
          </div>
          <Button type="button" variant="secondary" onClick={() => toggle(!mobile)}>
            Prévia · {mobile ? "Ver desktop" : "Ver celular"}
          </Button>
          <div className={panel + (mobile ? " max-w-xs" : "")}>
            <small>Patrocinado</small>
            <Photo src={img} />
            <h3 className={title}>{text || "Sua marca aqui"}</h3>
            <span>Conhecer oferta</span>
          </div>
          <Button type="submit" disabled={full}>
            Enviar para análise
          </Button>
        </>
      )}
    </form>
  );
}
