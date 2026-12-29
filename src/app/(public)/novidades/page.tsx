import { ProgressiveItems } from "@/components/ui/LoadMore";
import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { getSessionUser } from "@/server/auth/session";
import { getPublishedReleases } from "@/features/releases/queries";

export const metadata: Metadata = { title: "Novidades" };

export default async function Page() {
  const [user, releases] = await Promise.all([getSessionUser(), getPublishedReleases()]);
  const [current, ...previous] = releases;
  return (
    <AppShell user={user} active="/novidades">
      <PageHeader
        eyebrow="Secretfans"
        title="Novidades"
        description="O que mudou em cada versão do aplicativo."
      />
      {!current ? (
        <EmptyState
          title="Ainda sem novidades"
          description="Assim que sair uma versão nova, ela aparece aqui."
        />
      ) : (
        <div className="flex max-w-3xl flex-col gap-6">
          <ProgressiveItems layout="block">
            {[current, ...previous].map((r, i) => (
              <article
                key={r.id}
                className={
                  i === 0
                    ? "rounded-lg border border-accent bg-surface-alt p-5 shadow-glow-sm md:p-6"
                    : "rounded-lg border border-border bg-surface-alt p-5 md:p-6"
                }
              >
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="type-heading text-ink">v{r.version}</h2>
                  {i === 0 && <Badge tone="accent">Versão atual</Badge>}
                  <span className="type-caption text-ink-muted">{formatDate(r.published_at)}</span>
                </div>
                <p className="mt-1 type-feature-title text-ink">{r.title}</p>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 type-body text-ink-muted">
                  {r.items.map((item, n) => (
                    <li key={n}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </ProgressiveItems>
        </div>
      )}
    </AppShell>
  );
}
