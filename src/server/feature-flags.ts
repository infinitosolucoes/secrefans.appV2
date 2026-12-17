import "server-only";
import { cache } from "react";
import { createServerSupabase } from "@/server/auth/supabase";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";

/** Chaves de `feature_flags` que o código consulta. */
export const FEATURE_FLAGS = {
  events_enabled: {
    label: "Eventos",
    off: "Os eventos estão temporariamente indisponíveis.",
  },
  audience_age_verification: {
    label: "Verificação de idade do público",
    off: "A verificação de idade está temporariamente indisponível.",
  },
  payments_enabled: {
    label: "Pagamentos",
    off: "Os pagamentos estão temporariamente indisponíveis. Tente novamente mais tarde.",
  },
  creator_publishing: {
    label: "Publicação de criadores",
    off: "A publicação de conteúdo está temporariamente indisponível. Seu rascunho fica salvo.",
  },
  wallets: {
    label: "Carteira e saques",
    off: "Saques e alterações da chave Pix estão temporariamente indisponíveis.",
  },
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export const isFeatureFlagKey = (k: string): k is FeatureFlagKey => k in FEATURE_FLAGS;

/**
 * Lê todas as flags uma vez por requisição. Falha fechada: se o banco não responder, a flag conta
 * como desligada (é interruptor de dinheiro e de conteúdo +18; na dúvida, bloqueia).
 */
const loadFlags = cache(async (): Promise<Record<string, boolean>> => {
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.rpc("get_feature_flags");
    if (error || !data || typeof data !== "object" || Array.isArray(data)) return {};
    return data as Record<string, boolean>;
  } catch {
    return {};
  }
});

export async function isFeatureEnabled(key: FeatureFlagKey): Promise<boolean> {
  if (!PAID_FEATURES_ENABLED && (key === "payments_enabled" || key === "wallets")) return false;
  return (await loadFlags())[key] === true;
}

/** Mensagem para o usuário quando a flag está desligada; `null` quando está tudo liberado. */
export async function featureBlockedMessage(key: FeatureFlagKey): Promise<string | null> {
  return (await isFeatureEnabled(key)) ? null : FEATURE_FLAGS[key].off;
}
