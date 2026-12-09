import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { PageHeader } from "@/components/ui";
import { AnnouncementForm } from "@/features/super-admin/AnnouncementForm";
import { requireStaffMfa } from "@/server/auth/session";

export const metadata: Metadata = { title: "Comunicados · Admin" };

export default async function Page() {
  await requireStaffMfa("announcements.send");

  return (
    <>
      <PageHeader
        title="Comunicados"
        description="Envie avisos e divulgações em massa. O comunicado aparece em Notificações para as contas ativas do público selecionado."
      />
      <AnnouncementForm requestId={randomUUID()} />
    </>
  );
}
