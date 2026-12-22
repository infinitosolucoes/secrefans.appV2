import { createServerSupabase } from "@/server/auth/supabase";
import { redisReasons } from "@/server/security/redisDiagnostics";
import { formatDateTime } from "@/lib/format";

const labels: Record<string, string> = {
  signup: "Cadastros solicitados pelo mesmo IP",
  login_failed: "Falhas de login pelo mesmo IP",
  auth_limit: "Limite de autenticação atingido",
  redis_down: "Redis ficou indisponível",
  redis_recovered: "Recuperação do Redis confirmada",
  ...Object.fromEntries(
    Object.entries(redisReasons).map(([code, label]) => [
      `redis_down_${code}`,
      `Falha no Redis · ${label}`,
    ]),
  ),
  bank_change: "Dados de recebimento alterados",
  withdrawal_review: "Saque para revisão por valor, frequência ou alteração bancária",
  approval_review: "Revisar aprovação de criador",
  role_changed: "Permissão administrativa concedida ou alterada",
  role_removed: "Permissão administrativa removida",
  documents_pending: "Documentos de conta excluída aguardam revisão",
  domain_update_failed: "Não foi possível atualizar a lista de domínios",
  disposal_failed: "Falha no descarte de documentos",
};

export async function SecurityAlerts() {
  const db = await createServerSupabase();
  const { data, error } = await db.rpc("sf_security_feed");
  if (error) return <p role="alert">Não foi possível consultar alertas de segurança.</p>;
  if (!data?.length) return null;
  return (
    <section className="mb-6 rounded-xl border border-warning p-4">
      <h2 className="type-feature-title text-ink">Alertas de segurança</h2>
      <p className="text-sm text-ink-muted">
        Últimos 30 dias. Ocorrências agrupadas em intervalos de 15 minutos.
      </p>
      <ul className="mt-3 max-h-80 divide-y overflow-auto">
        {data.map((row) => (
          <li key={row.kind + row.subject + row.last_seen} className="py-2 text-sm">
            <strong>{labels[row.kind] ?? row.kind}</strong> · {row.hits}× ·{" "}
            {formatDateTime(row.last_seen)}
            {row.subject.length === 36 ? (
              <a className="ml-2 underline" href={"/super-admin/usuarios/" + row.subject}>
                Ver usuário
              </a>
            ) : row.subject.length === 16 ? (
              <span> · Origem {row.subject.slice(0, 8)}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
