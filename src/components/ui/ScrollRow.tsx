"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Carrossel horizontal com setas circulares (Criadores em destaque). Rolagem nativa também funciona. */
export function ScrollRow({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (dir: -1 | 1) =>
    ref.current?.scrollBy({ left: dir * (ref.current.clientWidth * 0.8), behavior: "smooth" });
  const arrow =
    "absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-border bg-surface/90 text-ink shadow-glow-sm hover:border-accent md:grid";
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Anterior"
        onClick={() => go(-1)}
        className={`${arrow} -left-4`}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <div
        ref={ref}
        role="group"
        aria-label={label}
        className="flex snap-x gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <button
        type="button"
        aria-label="Próximo"
        onClick={() => go(1)}
        className={`${arrow} -right-4`}
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
