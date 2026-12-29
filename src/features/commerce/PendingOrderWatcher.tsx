"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";

import { browserSupabase } from "@/lib/supabase-browser";
import { watchPage } from "@/lib/watch-page";

export function PendingOrderWatcher({
  orderId,
  retryCharge,
}: {
  orderId: string;
  retryCharge: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    return watchPage({
      interval: 5000,
      duration: 15 * 60_000,
      refresh: () => router.refresh(),
      async changed(signal) {
        if (retryCharge) return true;
        const { data, error } = await browserSupabase()
          .from("orders")
          .select("status")
          .eq("id", orderId)
          .abortSignal(signal)
          .single();
        if (error) throw error;
        return data.status !== "pending";
      },
    });
  }, [router, orderId, retryCharge]);
  return (
    <p className="type-caption text-ink-muted" aria-live="polite">
      Aguardando a confirmação do pagamento. Esta página atualiza sozinha.
    </p>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }}
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {copied ? "Código copiado" : "Copiar código Pix"}
    </Button>
  );
}
