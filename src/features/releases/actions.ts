"use server";

import { revalidatePath } from "next/cache";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { UUID_RE } from "@/features/content/constants";
import { parseItems, releaseFormSchema } from "./schemas";

export interface ReleaseResult {
  ok: boolean;
  message: string;
}

const DB_ERRORS: Record<string, string> = {
  "42501": "Acesso negado.",
  "23505": "Já existe uma versão com esse número.",
  P0002: "Versão não encontrada.",
};

function dbMessage(error: { code?: string; message?: string }): string {
  if (error.code && DB_ERRORS[error.code]) return DB_ERRORS[error.code]!;
  // 22023: mensagens do próprio banco são em português e sem dados sensíveis.
  if (error.code === "22023" && error.message) return error.message;
  return "Não foi possível salvar.";
}

function refresh() {
  revalidatePath("/super-admin/versoes");
  revalidatePath("/novidades");
  // O rodapé e a lateral mostram a versão atual em todo o site.
  revalidatePath("/", "layout");
}

/** Super Admin (MFA): cria ou edita uma versão (rascunho ou publicada); o banco valida e audita. */
export async function saveReleaseAction(
  _: ReleaseResult | null,
  fd: FormData,
): Promise<ReleaseResult> {
  await requireStaffMfa("settings.manage");
  const rawId = String(fd.get("id") ?? "");
  const parsed = releaseFormSchema.safeParse({
    id: rawId || undefined,
    version: fd.get("version"),
    title: fd.get("title"),
    items: parseItems(String(fd.get("items") ?? "")),
    publish: fd.get("publish") === "on",
    reason: fd.get("reason"),
  });
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const d = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("save_app_release", {
    // Postgres aceita null (nova versão); o tipo gerado não marca o parâmetro como opcional.
    p_id: (d.id ?? null) as string,
    p_version: d.version,
    p_title: d.title,
    p_items: d.items,
    p_publish: d.publish,
    p_reason: d.reason,
  });
  if (error) return { ok: false, message: dbMessage(error) };
  refresh();
  return {
    ok: true,
    message: d.publish ? "Versão publicada e registrada na auditoria." : "Rascunho salvo.",
  };
}

/** Exclui um rascunho (publicada fica no histórico). */
export async function deleteReleaseDraftAction(
  _: ReleaseResult | null,
  fd: FormData,
): Promise<ReleaseResult> {
  await requireStaffMfa("settings.manage");
  const id = String(fd.get("id") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  if (!UUID_RE.test(id)) return { ok: false, message: "Versão inválida." };
  if (reason.length < 5) return { ok: false, message: "Informe o motivo (mín. 5 caracteres)." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("delete_app_release_draft", { p_id: id, p_reason: reason });
  if (error) return { ok: false, message: dbMessage(error) };
  refresh();
  return { ok: true, message: "Rascunho excluído." };
}
