import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui";
import { CreatorDirectory } from "@/features/discovery/CreatorDirectory";
import { getSessionUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Criadores" };

export default async function Page() {
  const user = await getSessionUser();
  return (
    <AppShell user={user} active="/criadores">
      <PageHeader
        eyebrow="Comunidade"
        title="Criadores"
        description="Todos os criadores verificados da Secretfans."
      />
      <CreatorDirectory
        viewerId={user?.id}
        emptyTitle="Nenhum criador verificado ainda"
        emptyDescription="Criadores aparecem aqui depois da verificação de identidade."
      />
    </AppShell>
  );
}
