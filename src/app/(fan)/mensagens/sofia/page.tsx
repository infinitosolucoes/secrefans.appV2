import { AppShell } from "@/components/layout/AppShell";
import { SofiaChat } from "@/features/sofia/SofiaChat";
import { requireRole } from "@/server/auth/session";
import { sofiaEnabled } from "@/server/sofia/access";

export const metadata = { title: "Sofia IA · Ajuda", robots: { index: false, follow: false } };

export default async function Page() {
  const user = await requireRole(["fan", "creator"], "/mensagens/sofia");
  return (
    <AppShell user={user} active="/mensagens">
      <h1 className="sr-only">Sofia IA</h1>
      <div className="h-[min(740px,calc(100dvh-165px))] min-h-[480px]">
        <SofiaChat fan enabled={await sofiaEnabled()} />
      </div>
    </AppShell>
  );
}
