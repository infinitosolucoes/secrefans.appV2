"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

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

export function LoadMore({
  load,
  automatic,
}: {
  load: () => Promise<ReactNode>;
  automatic: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [state, setState] = useState<"idle" | "pending" | "error">("idle");
  const [content, setContent] = useState<ReactNode>(null);
  const request = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setState("pending");
    try {
      setContent(await load());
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
  if (state === "pending") return <FeedPlaceholder />;
  return (
    <div className="flex flex-col items-center gap-2 py-3">
      {state === "error" && (
        <p role="alert" className="text-center text-ink-muted">
          Não foi possível carregar mais publicações.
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
  );
}
