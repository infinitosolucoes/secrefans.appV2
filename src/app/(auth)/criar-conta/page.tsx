import { readAudienceAgeStatus } from "@/features/age-gate/status";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ageGateUrl } from "@/features/age-gate/constants";
import { approvedSignupProof } from "@/server/age-verification/proof";
import { createServerSupabase } from "@/server/auth/supabase";
import { AuthSplitLayout } from "@/components/layout/AppShell";
import { Alert } from "@/components/ui";
import { SignUpForm } from "@/features/identity/forms";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";

export const metadata: Metadata = { title: "Criar conta" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ perfil?: string }>;
}) {
  const { perfil } = await searchParams;
  const ageState = await readAudienceAgeStatus(await createServerSupabase());
  if (ageState !== "off" && !(ageState === "required" && (await approvedSignupProof()))) {
    redirect(ageGateUrl(perfil === "empresa" && process.env.NEXT_PUBLIC_SHOPPING_ENABLED === "true" ? "/criar-conta?perfil=empresa" : perfil === "criador" ? "/criar-conta?perfil=criador" : "/criar-conta"));
  }
  return (
    <AuthSplitLayout mode="criar-conta" title="Crie sua conta">
      {!PAID_FEATURES_ENABLED && (
        <Alert title="Você já pode usar o SecretFans de graça">
          <p>
            Crie sua conta, acompanhe criadores e troque mensagens. Assinaturas, compras de conteúdo
            e mimos ainda não estão disponíveis. Essas opções chegam em breve.
          </p>
        </Alert>
      )}
      <SignUpForm defaultIntent={perfil === "empresa" && process.env.NEXT_PUBLIC_SHOPPING_ENABLED === "true" ? "business" : perfil === "criador" ? "creator" : "fan"} />
    </AuthSplitLayout>
  );
}
