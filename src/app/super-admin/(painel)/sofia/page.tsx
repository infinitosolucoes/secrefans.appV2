import Link from "next/link";
import { inboxUrl } from "@/features/support/inbox";
import { buttonClasses } from "@/components/ui";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SofiaSettings } from "@/features/sofia/SofiaSettings";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { sofiaConfigured } from "@/server/sofia/access";
import { sofiaModelOverride } from "@/server/sofia/models";

export const metadata: Metadata = {
  title: "Sofia AI · Super Admin",
  robots: { index: false, follow: false },
};

const overview = z.object({
  config: z.object({
    enabled: z.boolean(),
    model: z.string(),
    daily_limit: z.number(),
    max_output_tokens: z.number(),
    prompt: z.string(),
    prompt_version: z.number(),
  }),
  metrics: z.object({
    attempts: z.number(),
    complete: z.number(),
    failed: z.number(),
    blocked: z.number(),
    cancelled: z.number(),
    unknown_usage: z.number(),
    input_tokens: z.number(),
    output_tokens: z.number(),
    estimated_cost: z.number(),
  }),
});

export default async function SofiaAdminPage() {
  const user = await requireStaffMfa("settings.manage");
  if (!user.roles.includes("super_admin")) redirect("/super-admin?erro=sem-permissao");
  const db = await createServerSupabase();
  const { data } = await db.rpc("sofia_admin_overview");
  const result = overview.safeParse(data);
  if (!result.success) return <p role="alert">A configuração da Sofia está indisponível.</p>;

  const { config, metrics } = result.data;
  const integer = new Intl.NumberFormat("pt-BR");
  const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 4,
  });
  const stats = [
    ["Tentativas", metrics.attempts],
    ["Concluídas", metrics.complete],
    ["Falhas", metrics.failed],
    ["Bloqueadas", metrics.blocked],
    ["Interrompidas", metrics.cancelled],
    ["Uso desconhecido", metrics.unknown_usage],
    ["Tokens de entrada", metrics.input_tokens],
    ["Tokens de saída", metrics.output_tokens],
    ["Custo estimado conhecido", currency.format(metrics.estimated_cost)],
  ] as const;
  return (
    <div className="space-y-6">
      <h1 className="type-feature-title text-ink">Sofia AI</h1>
      <nav className="flex flex-wrap gap-2" aria-label="Conversas de suporte">
        <Link href={inboxUrl("sofia")} className={buttonClasses("secondary", "sm")}>
          Respondidas pela Sofia
        </Link>
        <Link href={inboxUrl("equipe")} className={buttonClasses("secondary", "sm")}>
          Encaminhadas à equipe
        </Link>
      </nav>
      {process.env.DESTINY_AI_API_KEY?.trim() ? (
        <p className="text-sm text-ink-muted">
          Destiny AI para respostas e moderação. Modelo{" "}
          {process.env.DESTINY_AI_MODEL?.trim() || "automático conforme o catálogo da conta"}.
        </p>
      ) : (
        sofiaModelOverride() && (
          <p className="text-sm text-ink-muted">
            Neste ambiente, o Gemini 2.5 Flash Lite é usado para respostas e moderação.
          </p>
        )
      )}
      <SofiaSettings key={JSON.stringify(config)} config={config} configured={sofiaConfigured()} />
      <section aria-label="Uso nos últimos 30 dias">
        <h2 className="mb-3 font-semibold text-ink">Uso nos últimos 30 dias</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border bg-surface p-4">
              <dt className="text-sm text-ink-muted">{label}</dt>
              <dd className="text-xl font-semibold text-ink">
                {typeof value === "number" ? integer.format(value) : value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
