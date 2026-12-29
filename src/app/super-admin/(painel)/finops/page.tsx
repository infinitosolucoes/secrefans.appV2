import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";
import { sofiaConfigured } from "@/server/sofia/access";
import { destinyCatalog, chooseModel } from "@/server/sofia/destiny";
import { readPolicy } from "@/server/sofia/finops";
import { sofiaModelOverride } from "@/server/sofia/models";
import { overview } from "@/features/sofia/overview";
import { SofiaSettings } from "@/features/sofia/SofiaSettings";
import { PolicyForm } from "@/features/sofia/PolicyForm";

export const metadata = {
  title: "FinOps da Sofia · Super Admin",
  robots: { index: false, follow: false },
};
const card = "min-w-0 rounded-xl border border-border bg-surface p-5";
const number = (n: number) => n.toLocaleString("pt-BR");
const usd = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "USD", maximumFractionDigits: 8 });

async function pricedCount() {
  const { count, error } = await createServiceSupabase()
    .from("sofia_usage")
    .select("estimated_cost", { count: "exact", head: true })
    .gt("created_at", new Date(Date.now() - 30 * 86400000).toISOString())
    .not("estimated_cost", "is", null);
  return error ? null : count;
}

export default async function FinOps() {
  const user = await requireStaffMfa("settings.manage");
  if (!user.roles.includes("super_admin")) redirect("/super-admin?erro=sem-permissao");
  const db = await createServerSupabase();
  const destiny = !!process.env.DESTINY_AI_API_KEY?.trim();
  const fixed = process.env.DESTINY_AI_MODEL?.trim() || "";
  const [raw, settings, models, priced] = await Promise.all([
    db.rpc("sofia_admin_overview"),
    readPolicy().catch(() => null),
    destinyCatalog(new AbortController().signal).catch(() => []),
    pricedCount().catch(() => null),
  ]);
  const parsed = overview.safeParse(raw.data);
  if (!parsed.success) return <p role="alert">Não foi possível carregar o consumo da Sofia.</p>;
  const { config, metrics: m } = parsed.data;
  const automatic = models.length ? chooseModel(models) : "";
  const policy = settings?.policy;
  const model = destiny
    ? fixed || (policy && policy.model !== "auto" ? policy.model : automatic)
    : sofiaModelOverride() || config.model;
  const total = m.input_tokens + m.output_tokens;
  const target = policy?.target;
  const cost = priced || m.estimated_cost > 0 ? usd(m.estimated_cost) : "Sem estimativa";
  const stats = [
    ["Tokens registrados", number(total)],
    ["Custo conhecido", cost],
    ["Respostas concluídas", number(m.complete) + " de " + number(m.attempts)],
    ["Uso desconhecido", number(m.unknown_usage)],
  ];
  return (
    <div className="mx-auto max-w-6xl space-y-5 text-ink">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="type-feature-title">FinOps da Sofia</h1>
          <p className="text-sm text-ink-muted">
            Chat de fãs e criadores · Últimos 30 dias · Inclui moderação
          </p>
        </div>
        <Link className="text-sm underline" href="/super-admin/sofia">
          Configurações da Sofia
        </Link>
      </header>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className={card}>
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="mt-1 break-words text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="font-semibold">Consumo de tokens</h2>
          <div className="my-4 flex h-3 overflow-hidden rounded-full bg-surface-alt" aria-hidden>
            {total > 0 && (
              <>
                <div
                  className="bg-accent"
                  style={{ width: (m.input_tokens / total) * 100 + "%" }}
                />
                <div className="flex-1 bg-sky-500" />
              </>
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span>Entrada · {number(m.input_tokens)}</span>
            <span>Saída · {number(m.output_tokens)}</span>
          </div>
          <p className="mt-4 text-sm text-ink-muted">
            {m.failed} falhas · {m.blocked} bloqueios · {m.cancelled} interrupções
          </p>
        </section>
        <section className={card}>
          <h2 className="font-semibold">Meta de gasto em 30 dias</h2>
          <p className="my-2 font-medium">
            {target ? cost + " / " + usd(target) : "Sem meta definida"}
          </p>
          {target && (priced || m.estimated_cost > 0) ? (
            <>
              <progress
                className="w-full accent-accent"
                aria-label="Custo conhecido em relação à meta"
                value={Math.min(m.estimated_cost, target)}
                max={target}
              />
              <p>
                {m.estimated_cost >= target
                  ? "Meta atingida"
                  : "Meta informativa, sem bloqueio automático"}
              </p>
            </>
          ) : null}
          <p className="text-sm text-ink-muted">
            {priced === null
              ? "Cobertura de preços indisponível."
              : number(priced) +
                " de " +
                number(m.attempts) +
                " tentativas com custo registrado."}{" "}
            O valor exclui chamadas sem tarifa e o suporte automático. Confira a fatura no provedor.
          </p>
        </section>
      </div>
      <section className={card + " space-y-4"}>
        <h2 className="break-words font-semibold">
          {destiny ? "Destiny AI" : "AI Gateway"} ·{" "}
          {sofiaConfigured() ? model || "Catálogo indisponível" : "Sem credencial"} ·{" "}
          {config.enabled ? "Habilitada" : "Desativada"}
        </h2>
        {destiny ? (
          settings && automatic ? (
            <PolicyForm
              key={settings.revision}
              policy={settings.policy}
              revision={settings.revision}
              models={models}
              automatic={automatic}
              fixed={fixed}
            />
          ) : (
            <p role="alert">
              Não foi possível carregar a política ou o catálogo da Destiny. As alterações estão
              suspensas.
            </p>
          )
        ) : (
          <p>Use o seletor do Gateway abaixo.</p>
        )}
        <p className="text-sm text-ink-muted">
          As tarifas valem apenas para novas chamadas do modelo indicado. O modo automático pode
          mudar de modelo conforme o catálogo.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Limites do chat</h2>
        <SofiaSettings
          key={JSON.stringify(config)}
          config={config}
          configured={sofiaConfigured()}
          destiny={destiny}
        />
      </section>
      {!!settings?.history.length && (
        <details className={card}>
          <summary className="cursor-pointer font-semibold">
            Histórico de modelos e tarifas · últimas 50 alterações
          </summary>
          {settings.history.map((h) => (
            <p key={h.at} className="mt-3 break-words text-sm">
              {new Date(h.at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} ·{" "}
              {h.policy.model} · {h.policy.priceModel} · {h.policy.input ?? "—"} /{" "}
              {h.policy.output ?? "—"} US$/milhão · {h.reason} · {h.actor}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
