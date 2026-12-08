import Link from "next/link";
import type { ReactNode } from "react";

export function LegalDocument({
  title,
  version,
  children,
}: {
  title: string;
  version: string;
  children: ReactNode;
}) {
  return (
    <main id="conteudo" className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
      <article className="rounded-lg border border-border bg-surface-alt p-5 sm:p-10">
        <h1 className="type-heading text-ink">{title}</h1>
        <p className="mt-2 type-label text-ink-muted">Minuta para revisão · versão {version}</p>
        <div className="mt-8 space-y-7 type-body text-ink">{children}</div>
        <nav
          aria-label="Documentos legais"
          className="mt-8 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5 type-body"
        >
          <Link className="text-accent-text underline" href="/termos">
            Termos de Uso
          </Link>
          <Link className="text-accent-text underline" href="/privacidade">
            Política de Privacidade
          </Link>
        </nav>
      </article>
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
