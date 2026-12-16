import { Check, CheckCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ReceiptStatus } from "./receipts";

export function MessageReceipt({
  status,
  bubble = false,
}: {
  status: ReceiptStatus | null;
  bubble?: boolean;
}) {
  if (!status) return null;
  const Icon = status === "Enviada" ? Check : CheckCheck;
  return (
    <span
      role="img"
      aria-label={status}
      title={status}
      className={cn(
        "inline-flex shrink-0 items-center align-middle motion-safe:transition-colors",
        bubble ? "rounded-full bg-zinc-950/80 px-1" : "mr-1",
        status === "Lida"
          ? bubble
            ? "text-green-400"
            : "text-green-400 claro:text-green-700"
          : bubble
            ? "text-zinc-300"
            : "text-zinc-400 claro:text-zinc-600",
      )}
    >
      <Icon aria-hidden className="size-4" strokeWidth={2.5} />
    </span>
  );
}
