"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { SOFIA_MODELS } from "./protocol";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { sofiaConfigured } from "@/server/sofia/access";

const settings = z.object({
  enabled: z.boolean(),
  model: z.enum(SOFIA_MODELS.map(([model]) => model)),
  dailyLimit: z.coerce.number().int().min(1).max(100),
  maxTokens: z.coerce.number().int().min(256).max(2048),
  prompt: z.string().trim().min(1).max(4000),
  reason: z.string().trim().min(5).max(500),
});

export type SettingsResult = { ok: boolean; message: string };

export async function saveSofiaSettings(
  _previous: SettingsResult,
  form: FormData,
): Promise<SettingsResult> {
  const user = await requireStaffMfa("settings.manage");
  if (!user.roles.includes("super_admin"))
    return { ok: false, message: "Acesso restrito ao Super Admin." };

  const parsed = settings.safeParse({
    enabled: form.get("enabled") === "on",
    model: form.get("model"),
    dailyLimit: form.get("dailyLimit"),
    maxTokens: form.get("maxTokens"),
    prompt: form.get("prompt"),
    reason: form.get("reason"),
  });
  if (!parsed.success)
    return { ok: false, message: "Confira os campos, os limites e o motivo da alteração." };
  const config = parsed.data;
  if (config.enabled && !sofiaConfigured()) {
    return {
      ok: false,
      message: "Configure a credencial da IA neste ambiente antes de ativar a Sofia.",
    };
  }
  const db = await createServerSupabase();
  const { error } = await db.rpc("sofia_admin_update", {
    p_enabled: config.enabled,
    p_model: config.model,
    p_daily_limit: config.dailyLimit,
    p_max_tokens: config.maxTokens,
    p_prompt: config.prompt,
    p_reason: config.reason,
  });
  if (error) return { ok: false, message: "Não foi possível salvar as configurações da Sofia." };
  revalidatePath("/super-admin/sofia");
  revalidatePath("/super-admin/finops");
  revalidatePath("/estudio", "layout");
  return { ok: true, message: "Configuração salva e registrada na auditoria." };
}
