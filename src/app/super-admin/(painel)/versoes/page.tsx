import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardTitle, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { hasPermission } from "@/server/authorization/roles";
import { requireStaffMfa } from "@/server/auth/session";
import { DeleteDraftForm, ReleaseForm } from "@/features/releases/ReleaseForm";
import { getAllReleases } from "@/features/releases/queries";
import { compareVersions } from "@/features/releases/schemas";

export const metadata: Metadata = { title: "Versões · Admin" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string }>;
}) {
  const user = await requireStaffMfa("settings.read");
  const canManage = hasPermission(user.roles, "settings.manage");
  const { editar } = await searchParams;
  const releases = (await getAllReleases()).sort((a, b) => compareVersions(b.version, a.version));
  const editing = releases.find((r) => r.id === editar);
  const current = releases
    .filter((r) => r.status === "published")
    .sort((a, b) => +new Date(b.published_at ?? 0) - +new Date(a.published_at ?? 0))[0];

  return (
    <>
      <PageHeader
        eyebrow="Plataforma"
        title="Versões e novidades"
        description="Publique a versão do aplicativo e o que mudou. A versão atual (a última publicada) aparece no rodapé e na lateral do site, e a lista completa em /novidades."
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="flex flex-col gap-4">
          <Card>
            <CardTitle>Versão atual</CardTitle>
            <p className="mt-2 text-4xl font-black text-accent-text">
              {current ? `v${current.version}` : "—"}
            </p>
            <p className="type-caption text-ink-muted">
              {current
                ? `${current.title} · publicada em ${formatDate(current.published_at)}`
                : "Nenhuma versão publicada: o site não mostra versão."}
            </p>
          </Card>
          <Card>
            <CardTitle>Histórico</CardTitle>
            <ul className="mt-3 flex flex-col divide-y divide-border">
              {releases.length === 0 && (
                <li className="py-3 type-caption text-ink-muted">Nenhuma versão criada.</li>
              )}
              <ProgressiveItems layout="list">
                {releases.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="type-label font-bold text-ink">v{r.version}</span>
                    <Badge tone={r.status === "published" ? "success" : "neutral"}>
                      {r.status === "published" ? "Publicada" : "Rascunho"}
                    </Badge>
                    <span className="min-w-0 flex-1 truncate type-caption text-ink-muted">
                      {r.title}
                    </span>
                    {canManage && (
                      <Link
                        href={`/super-admin/versoes?editar=${r.id}`}
                        className="type-caption text-accent-text hover:underline"
                      >
                        Editar
                      </Link>
                    )}
                  </li>
                ))}
              </ProgressiveItems>
            </ul>
          </Card>
        </section>
        {canManage && (
          <section className="flex flex-col gap-4">
            <Card>
              <CardTitle>{editing ? `Editar v${editing.version}` : "Nova versão"}</CardTitle>
              <div className="mt-4">
                <ReleaseForm
                  key={editing?.id ?? "nova"}
                  idSuffix={editing?.id ?? "nova"}
                  initial={
                    editing && {
                      id: editing.id,
                      version: editing.version,
                      title: editing.title,
                      items: editing.items,
                      published: editing.status === "published",
                    }
                  }
                />
              </div>
              {editing && (
                <p className="mt-4 type-caption">
                  <Link href="/super-admin/versoes" className="text-accent-text hover:underline">
                    Cancelar edição e criar outra versão
                  </Link>
                </p>
              )}
            </Card>
            {editing?.status === "draft" && (
              <Card>
                <DeleteDraftForm id={editing.id} />
              </Card>
            )}
          </section>
        )}
      </div>
    </>
  );
}
