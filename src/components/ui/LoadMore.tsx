"use client";
import { PAGE_SIZE, automaticBatch } from "@/lib/pagination";
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export function FeedPlaceholder() {
  return (
    <div
      role="status"
      className="space-y-4 rounded-lg border border-border bg-surface-alt p-5 claro:bg-surface"
    >
      <span className="sr-only">Carregando publicações…</span>
      <div aria-hidden className="flex items-center gap-3 motion-safe:animate-pulse">
        <div className="size-11 rounded-full bg-border" />
        <div className="h-4 w-1/3 rounded bg-border" />
      </div>
      <div aria-hidden className="h-3 w-5/6 rounded bg-border" />
      <div aria-hidden className="aspect-video rounded-lg bg-border motion-safe:animate-pulse" />
    </div>
  );
}

type Layout = "feed" | "block" | "list" | "table";
function Slot({
  layout,
  children,
  columns,
}: {
  layout: Layout;
  children: ReactNode;
  columns?: number;
}) {
  if (layout === "list") return <li className="col-span-full list-none">{children}</li>;
  if (layout === "table")
    return (
      <tr>
        <td colSpan={columns}>
          <div className="sticky left-0 w-fit min-w-[min(16rem,60vw)] px-2">{children}</div>
        </td>
      </tr>
    );
  return <div className="col-span-full">{children}</div>;
}

export function LoadMore({
  layout = "feed",
  columns,
  load,
  automatic,
}: {
  load: () => Promise<ReactNode> | void;
  automatic: boolean;
  layout?: Layout;
  columns?: number;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [state, setState] = useState<"idle" | "pending" | "error">("idle");
  const [content, setContent] = useState<ReactNode>(null);
  const request = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const pending = load();
      if (!pending) return;
      setState("pending");
      setContent(await pending);
    } catch {
      busy.current = false;
      setState("error");
    }
  }, [load]);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    if (
      !automatic ||
      state !== "idle" ||
      connection?.saveData ||
      !button.current ||
      !("IntersectionObserver" in window)
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          observer.disconnect();
          void request();
        }
      },
      { rootMargin: "0px 0px 400px" },
    );
    observer.observe(button.current);
    return () => observer.disconnect();
  }, [request, automatic, state]);

  if (content !== null) return <>{content}</>;
  if (state === "pending")
    return (
      <Slot layout={layout} columns={columns}>
        {layout === "feed" ? (
          <FeedPlaceholder />
        ) : (
          <div
            role="status"
            className="flex min-h-16 items-center justify-center gap-3 text-sm text-ink-muted"
          >
            <span
              className="size-4 rounded-full border-2 border-border border-t-accent motion-safe:animate-spin"
              aria-hidden
            />
            Carregando mais itens…
          </div>
        )}
      </Slot>
    );
  return (
    <Slot layout={layout} columns={columns}>
      <div className="flex flex-col items-center gap-2 py-3">
        {state === "error" && (
          <p role="alert" className="text-center text-ink-muted">
            Não foi possível carregar os próximos itens.
          </p>
        )}
        <button
          ref={button}
          type="button"
          onClick={request}
          className="min-h-11 rounded-full border border-border bg-surface px-6 type-label text-ink hover:bg-surface-alt focus-visible:outline-accent"
        >
          {state === "error" ? "Tentar novamente" : "Carregar mais"}
        </button>
      </div>
    </Slot>
  );
}

// Para listas já necessárias no servidor (resumos, filtros e dados em tempo real).
// Mantém os itens montados ao atualizar os dados sem armazenar uma cópia das linhas.
export function ProgressiveItems({
  children,
  layout = "block",
  columns,
}: {
  children: ReactNode;
  layout?: Layout;
  columns?: number;
}) {
  const [batch, setBatch] = useState(1);
  const items = Children.toArray(children);
  const end = batch * PAGE_SIZE;
  return (
    <>
      {items.slice(0, end)}
      {items.length > end && (
        <LoadMore
          key={batch}
          layout={layout}
          columns={columns}
          automatic={automaticBatch(batch)}
          load={() => setBatch((n) => n + 1)}
        />
      )}
    </>
  );
}
