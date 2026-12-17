"use client";
import { useEffect, useRef, useState } from "react";
import { track } from "./track";
import { panel, row, Photo } from "./ui";
import { buttonClasses, Button } from "@/components/ui";
export function Card({
  token,
  title,
  image,
  url,
  brand,
  code,
  logged,
  saved,
  ad,
  description,
  phone,
  store,
}: {
  token: string;
  title: string;
  image: string;
  url: string;
  brand?: string;
  code?: string;
  logged: boolean;
  saved?: boolean;
  ad?: boolean;
  description?: string;
  phone?: string;
  store?: string;
}) {
  const ref = useRef<HTMLElement>(null),
    [hidden, hide] = useState(false),
    [favorite, save] = useState(saved),
    [message, set] = useState("");
  useEffect(() => {
    const el = ref.current;
    if (!el || hidden) return;
    let timer: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry && entry.intersectionRatio >= 0.5)
          timer = setTimeout(() => {
            if (document.visibilityState === "visible") {
              void track(token, "view");
              io.disconnect();
            }
          }, 1000);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, [token, hidden]);
  if (hidden) return null;
  return (
    <article
      ref={ref}
      className={panel + (ad ? " mb-5 bg-gradient-to-br from-accent/10 to-transparent" : "")}
    >
      <div className="flex justify-between gap-2 text-sm font-semibold text-ink-muted">
        {ad ? "Patrocinado · " : ""}
        {brand}
        {ad && <button onClick={() => hide(true)}>Ocultar</button>}
      </div>
      <Photo
        src={image}
        alt={title}
        className={ad ? "max-h-80 w-full rounded-xl object-cover" : undefined}
      />
      <h3 className="text-xl font-bold">{title}</h3>
      {description && <p className="text-sm text-ink-muted">{description}</p>}
      <div className={row}>
        {code && (
          <Button
            variant="outline"
            onClick={async () => {
              await navigator.clipboard.writeText(code);
              set("Cupom copiado");
              void track(token, "copy");
            }}
          >
            Copiar {code}
          </Button>
        )}
        <a
          className={buttonClasses("primary", "sm")}
          href={url}
          rel="sponsored noreferrer"
          target={url.startsWith("/") ? undefined : "_blank"}
          onClick={() => void track(token, url.startsWith("https://wa.me/") ? "whatsapp" : "click")}
        >
          {url.startsWith("/") ? "Ver vitrine" : ad ? "Conhecer oferta" : "Visitar loja"}
        </a>
        {phone && (
          <a
            href={"https://wa.me/" + phone}
            target="_blank"
            rel="noreferrer"
            onClick={() => void track(token, "whatsapp")}
          >
            WhatsApp
          </a>
        )}
        {store && <a href={store}>Vitrine</a>}
        {logged && !ad && (
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              if (await track(token, favorite ? "remove" : "save")) save(!favorite);
            }}
          >
            {favorite ? "♥ Salvo" : "♡ Salvar"}
          </Button>
        )}
        {logged && (
          <button
            className="text-xs text-ink-muted"
            onClick={async () => {
              await track(token, "report");
              set("Denúncia enviada");
            }}
          >
            Denunciar
          </button>
        )}
      </div>
      <span role="status">{message}</span>
    </article>
  );
}
