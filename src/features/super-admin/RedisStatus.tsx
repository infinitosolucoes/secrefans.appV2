"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/format";
import { redisReasons } from "@/server/security/redisDiagnostics";
import { checkRedis } from "./redis-action";

type Status = Awaited<ReturnType<typeof checkRedis>>;

export function RedisStatus() {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>();
  useEffect(() => {
    let disposed = false;
    let pending = false;
    let last: Status | undefined;
    async function update() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const current = await checkRedis();
        if (disposed) return;
        if (last?.reason && !current.reason && !current.history)
          current.recoveredAt = current.checkedAt;
        else if (!current.history && !current.reason)
          current.recoveredAt = last?.recoveredAt ?? null;
        setStatus(current);
        const changed = last
          ? last.reason !== current.reason || last.recoveredAt !== current.recoveredAt
          : current.reason || current.recoveredAt;
        if (current.history && changed) router.refresh();
        last = current;
      } catch {
        if (!disposed) setStatus(null);
      } finally {
        pending = false;
      }
    }
    void update();
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [router]);

  return (
    <section
      className={`mb-6 rounded-xl border p-4 ${status?.reason ? "border-warning" : "border-line"}`}
    >
      <h2 className="type-feature-title text-ink">Redis · Limite de tentativas</h2>
      <div role="status" className="mt-1 text-sm">
        {!status ? (
          status === null ? (
            "Não foi possível verificar o Redis."
          ) : (
            "Verificando conexão…"
          )
        ) : status.reason ? (
          <p>
            <strong>Indisponível</strong> · {redisReasons[status.reason]}. Cada instância conta as
            tentativas separadamente.
          </p>
        ) : (
          <p>
            <strong>Operacional</strong> · Contagem compartilhada entre instâncias.
          </p>
        )}
        {status?.recoveredAt && (
          <p>Última recuperação confirmada em {formatDateTime(status.recoveredAt)}.</p>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        {status && <>Verificado em {formatDateTime(status.checkedAt)} (Brasília) · </>}
        Atualização a cada minuto com o painel visível.
        {status && !status.history && " Histórico indisponível. Apenas esta sessão será exibida."}
      </p>
    </section>
  );
}
