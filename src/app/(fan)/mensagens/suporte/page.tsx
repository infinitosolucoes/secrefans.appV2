import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { buttonClasses, PageHeader } from "@/components/ui";
import { SUPPORT_PATH, supportPage } from "@/features/support/constants";
import { SupportConversation } from "@/features/support/SupportConversation";
import { requireUser } from "@/server/auth/session";
import { sofiaEnabled } from "@/server/sofia/access";

export const metadata: Metadata = { title: "Chat com o suporte" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ pagina?: string }>;
}) {
  const user = await requireUser(SUPPORT_PATH);
  const page = supportPage((await searchParams).pagina);

  return (
    <AppShell user={user} active="/mensagens">
      <PageHeader
        title="Chat com o suporte"
        description="Converse em particular com a equipe do SecretFans."
        actions={
          <Link href="/mensagens" className={buttonClasses("secondary", "sm")}>
            Mensagens
          </Link>
        }
      />
      {(await sofiaEnabled()) && (
        <div className="mb-5 flex max-w-3xl flex-wrap items-center gap-3">
          <Link href="/mensagens/sofia" className={buttonClasses("secondary", "sm")}>
            Perguntar à Sofia IA
          </Link>
          <p className="type-caption text-ink-muted">
            A Sofia também responde aqui a dúvidas sobre anexos e publicações pagas. Se precisar de
            ajuda da equipe, marque a opção abaixo.
          </p>
        </div>
      )}
      <SupportConversation
        userId={user.id}
        page={page}
        href={(number) => (number === 1 ? SUPPORT_PATH : `${SUPPORT_PATH}?pagina=${number}`)}
      />
    </AppShell>
  );
}
