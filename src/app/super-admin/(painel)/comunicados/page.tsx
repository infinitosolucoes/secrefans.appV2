import type { Metadata } from "next";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { buttonClasses, PageHeader } from "@/components/ui";
import { AnnouncementForm } from "@/features/super-admin/AnnouncementForm";
import { requireStaffMfa } from "@/server/auth/session";

export const metadata: Metadata = { title: "Comunicados · Admin" };

export default async function Page() {
  const user = await requireStaffMfa("announcements.send");

  return (
    <>
      <PageHeader
        title="Comunicados"
        description="Envie avisos por notificação, publique no feed e atenda fãs e criadores."
        actions={
          <Link
            href="/super-admin/comunicados/suporte"
            className={buttonClasses("secondary", "sm")}
          >
            Conversas de suporte
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 type-feature-title text-ink">Enviar notificação</h2>
          <p className="mb-4 text-ink-muted">Aparece em Notificações para o público selecionado.</p>
          <AnnouncementForm requestId={randomUUID()} />
        </section>
        <section>
          <h2 className="mb-2 type-feature-title text-ink">Publicar no feed de todos</h2>
          <p className="mb-4 text-ink-muted">
            Aparece em Seguindo e Para você para fãs e criadores.
          </p>
          <AnnouncementForm requestId={randomUUID()} feedUserId={user.id} />
        </section>
      </div>
    </>
  );
}
