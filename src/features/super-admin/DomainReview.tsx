import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/server/auth/supabase";
import { requireStaffMfa } from "@/server/auth/session";

async function review(data: FormData) {
  "use server";
  const user = await requireStaffMfa();
  if (!user.roles.includes("super_admin")) throw new Error("Sem permissão");
  const db = await createServerSupabase();
  const domains = data.getAll("domain").map(String);
  if (!domains.length) return;
  const { error } = await db.rpc("sf_review_domains", {
    p_domains: domains,
    p_state: String(data.get("decision")),
  });
  if (error) throw new Error("Não foi possível registrar a revisão.");
  revalidatePath("/super-admin");
}

export async function DomainReview() {
  const db = await createServerSupabase();
  const { data, error } = await db.rpc("sf_pending_domains");
  if (error) return <p role="alert">Não foi possível consultar a lista de domínios.</p>;
  if (!data?.length) return null;
  return (
    <details className="mb-6 rounded-xl border p-4">
      <summary className="cursor-pointer font-semibold">
        Domínios descartáveis para revisão ({data[0]?.total})
      </summary>
      <p className="my-3 text-sm">
        Revise até 50 por vez. O bloqueio também vale para subdomínios. Ignore provedores legítimos.
      </p>
      <form action={review}>
        <div className="grid max-h-64 gap-2 overflow-auto md:grid-cols-2">
          {data.map(({ domain }) => (
            <label key={domain} className="break-all">
              <input type="checkbox" name="domain" value={domain} /> {domain}
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          <button className="underline" name="decision" value="ignore">
            Ignorar selecionados
          </button>
          <button className="font-semibold underline" name="decision" value="block">
            Bloquear selecionados
          </button>
        </div>
      </form>
    </details>
  );
}
