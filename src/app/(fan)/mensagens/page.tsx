import type { Metadata } from "next";
import Link from "next/link";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import { Megaphone } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Alert, buttonClasses, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { requireUser } from "@/server/auth/session";
import { setDmPolicyAction } from "@/features/messages/actions";
import { getDmPolicy, getInbox } from "@/features/messages/queries";
import { MessagesShell } from "@/features/messages/MessagesShell";
import { PresenceSwitch } from "@/features/messages/ChatPresence";
import { SUPPORT_PATH } from "@/features/support/constants";

export const metadata: Metadata = { title: "Mensagens" };

const ERRORS: Record<string, string> = {
  P0001: "Este criador só recebe mensagens de assinantes. Assine para conversar.",
  P0002: "Não foi possível abrir esta conversa.",
  "42501": "Não foi possível abrir esta conversa.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const user = await requireUser("/mensagens");
  const { erro } = await searchParams;
  const isCreator = user.roles.includes("creator");
  const [inbox, policy] = await Promise.all([
    getInbox(user.id),
    isCreator ? getDmPolicy(user.id) : Promise.resolve(null),
  ]);

  return (
    <AppShell user={user} active="/mensagens" chatContacts={inbox.map((c) => c.otherId)}>
      <PageHeader
        title="Mensagens"
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={SUPPORT_PATH} className={buttonClasses("secondary", "sm")}>
              Falar com o suporte
            </Link>
            {isCreator && PAID_FEATURES_ENABLED && (
              <Link href="/mensagens/massa" className={buttonClasses("secondary", "sm")}>
                <Megaphone className="size-4" aria-hidden />
                Mensagem em massa
              </Link>
            )}
          </div>
        }
      />
      <div className="mb-5 flex flex-col gap-5">
        <PresenceSwitch />
        {erro && <Alert tone="error">{ERRORS[erro] ?? ERRORS.P0002}</Alert>}

        {isCreator && (
          <form
            action={setDmPolicyAction}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-alt p-4"
          >
            <span className="type-label font-semibold text-ink">Quem pode me mandar mensagem:</span>
            {(
              [
                ["subscribers", "Só assinantes"],
                ["everyone", "Qualquer fã logado"],
              ] as const
            )
              .filter(([value]) => PAID_FEATURES_ENABLED || value === "everyone")
              .map(([value, label]) => (
                <button
                  key={value}
                  type="submit"
                  name="policy"
                  value={value}
                  aria-pressed={policy === value}
                  className={cn(
                    "inline-flex h-9 items-center rounded-pill border px-4 type-label",
                    policy === value
                      ? "border-accent font-semibold text-accent-text"
                      : "border-border text-ink-muted hover:text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
          </form>
        )}
      </div>
      <MessagesShell userId={user.id} inbox={inbox}>
        <div className="grid flex-1 place-items-center p-8 text-center">
          <div>
            <p className="type-feature-title text-ink">
              {inbox.length === 0 ? "Nenhuma conversa ainda" : "Selecione uma conversa"}
            </p>
            <p className="mx-auto mt-1 max-w-sm type-body text-ink-muted">
              {inbox.length === 0
                ? isCreator
                  ? "Quando um fã mandar mensagem, ela aparece aqui."
                  : "Abra o perfil de um criador e toque em Mensagem para começar."
                : "Escolha uma conversa na lista para ler e responder."}
            </p>
          </div>
        </div>
      </MessagesShell>
    </AppShell>
  );
}
