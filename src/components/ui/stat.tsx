import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Card de indicador (Studio, Carteira, Financeiro): rótulo, ícone em anel, valor grande e legenda. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = false,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  /** Valor em rosa (ex.: saldo disponível, receita líquida). */
  accent?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "@container flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-surface-alt p-4 xl:p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="type-label font-normal text-ink-muted">{label}</p>
        <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent text-accent">
          <Icon className="size-5" aria-hidden />
        </span>
      </div>
      <p
        className={cn(
          "text-[clamp(1.25rem,12cqw,1.75rem)] leading-tight font-extrabold tracking-tight tabular-nums",
          accent ? "text-accent-text" : "text-ink",
        )}
      >
        {value}
      </p>
      {hint && <p className="type-caption text-ink-muted">{hint}</p>}
    </div>
  );
}
