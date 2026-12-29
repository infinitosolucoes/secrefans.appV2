"use server";
import { revalidatePath } from "next/cache";
import { requireStaffMfa } from "@/server/auth/session";
import { createServiceSupabase } from "@/server/auth/supabase";
import { chooseModel, destinyCatalog } from "@/server/sofia/destiny";
import { policyKey, policySchema, readPolicy } from "@/server/sofia/finops";

export async function savePolicy(_: string, form: FormData) {
  const user = await requireStaffMfa("settings.manage");
  if (!user.roles.includes("super_admin")) return "Acesso restrito.";
  const reason = String(form.get("reason") ?? "").trim();
  if (reason.length < 5 || reason.length > 500) return "Informe o motivo da alteração.";
  const amount = (key: string) => {
    const value = String(form.get(key) ?? "").trim();
    return value === ""
      ? null
      : /^\d+([.,]\d{1,8})?$/.test(value)
        ? Number(value.replace(",", "."))
        : NaN;
  };
  const conflict = "A configuração mudou. Recarregue a página antes de salvar.";
  try {
    const [models, current] = await Promise.all([
      destinyCatalog(new AbortController().signal),
      readPolicy(),
    ]);
    if (current.revision !== form.get("revision")) return conflict;
    const model = String(form.get("model"));
    const fixed = process.env.DESTINY_AI_MODEL?.trim();
    if ((fixed && model !== fixed) || (model !== "auto" && !models.includes(model)))
      return "Modelo indisponível no catálogo.";
    const priceModel = model === "auto" ? chooseModel(models) : model;
    if (form.get("priceModel") !== priceModel) return conflict;
    const parsed = policySchema.safeParse({
      model,
      priceModel,
      input: amount("input"),
      output: amount("output"),
      target: amount("target"),
    });
    if (!parsed.success)
      return "Preencha as duas tarifas ou deixe ambas vazias. A meta deve ser positiva.";
    const policy = parsed.data;
    const at = new Date().toISOString();
    const history = [{ actor: user.id, at, reason, policy }, ...current.history].slice(0, 50);
    const row = {
      key: policyKey,
      description: "FinOps da Sofia",
      value: { policy, history },
      updated_by: user.id,
      updated_at: at,
    };
    const table = createServiceSupabase().from("platform_settings");
    const query = current.revision
      ? table.update(row).eq("key", policyKey).eq("updated_at", current.revision)
      : table.insert(row);
    const { error, data } = await query.select("key").maybeSingle();
    if (error && error.code !== "23505")
      return "Falha ao salvar a política. Confira as permissões do banco.";
    if (!data) return conflict;
  } catch {
    return "Não foi possível validar o catálogo ou a configuração. Tente novamente.";
  }
  revalidatePath("/super-admin/finops");
  revalidatePath("/super-admin/sofia");
  return "Configuração salva para as próximas conversas.";
}
