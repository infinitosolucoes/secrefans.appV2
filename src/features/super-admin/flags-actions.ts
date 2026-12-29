"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { yotiConfiguration } from "@/server/age-verification/yoti";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { isFeatureFlagKey } from "@/server/feature-flags";
import type { SettingResult } from "./settings-actions";

/** Super Admin (MFA): liga ou desliga uma flag com motivo; o banco audita o valor anterior e o novo. */
export async function setFeatureFlagAction(
  _: SettingResult | null,
  fd: FormData,
): Promise<SettingResult> {
  await requireStaffMfa("settings.manage");
  const key = String(fd.get("key") ?? "");
  if (!isFeatureFlagKey(key)) return { ok: false, message: "Flag desconhecida." };
  const enable = fd.get("enable");
  if (enable !== "true" && enable !== "false") return { ok: false, message: "Pedido inválido." };
  if (
    key === "audience_age_verification" &&
    enable === "true" &&
    !yotiConfiguration((await headers()).get("host"))
  ) {
    return {
      ok: false,
      message: "Configure as credenciais da Yoti e a origem HTTPS deste ambiente.",
    };
  }
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 5) return { ok: false, message: "Informe o motivo (mín. 5 caracteres)." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("set_feature_flag", {
    p_key: key,
    p_enabled: enable === "true",
    p_reason: reason,
  });
  if (error)
    return {
      ok: false,
      message: error.code === "42501" ? "Acesso negado." : "Não foi possível salvar.",
    };
  // Vale já na próxima requisição; o painel e as telas de compra/publicação releem o estado.
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: enable === "true" ? "Flag ligada e registrada." : "Flag desligada e registrada.",
  };
}
