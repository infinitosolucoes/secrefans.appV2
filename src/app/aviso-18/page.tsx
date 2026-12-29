import { readAudienceAgeStatus } from "@/features/age-gate/status";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Logo } from "@/components/layout/Logo";
import { buttonClasses } from "@/components/ui";
import { confirmAgeAction, startAgeVerificationAction } from "@/features/age-gate/actions";
import { safeAgeReturn } from "@/features/age-gate/constants";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";
import { approvedSignupProof, currentAgeCheckId } from "@/server/age-verification/proof";
import { yotiConfiguration } from "@/server/age-verification/yoti";

export const metadata: Metadata = {
  title: "Conteúdo para maiores de 18 anos",
  robots: { index: false },
};

const messages: Record<string, string> = {
  indisponivel: "A verificação está indisponível. Tente novamente em instantes.",
  cancelada: "A verificação foi cancelada. Você pode iniciar uma nova tentativa.",
  pendente: "O resultado ainda está em processamento.",
  expirada: "Esta verificação expirou. Inicie uma nova tentativa.",
  "nao-confirmada":
    "Não foi possível confirmar sua maioridade. Tente outro documento aceito ou fale com o atendimento.",
  limite: "Você iniciou muitas verificações. Aguarde alguns minutos e tente novamente.",
};

export default async function AvisoMaioridade({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; status?: string }>;
}) {
  const { next, status } = await searchParams;
  const supabase = await createServerSupabase();
  const [
    mode,
    {
      data: { user },
    },
  ] = await Promise.all([readAudienceAgeStatus(supabase), supabase.auth.getUser()]);
  const desired = safeAgeReturn(next);
  const destination = user
    ? desired
    : desired.startsWith("/criar-conta")
      ? desired
      : "/criar-conta";
  const config = yotiConfiguration((await headers()).get("host"));
  const proof = mode === "required" && !user ? await approvedSignupProof() : null;
  const id = status === "pendente" || status === "indisponivel" ? await currentAgeCheckId() : null;
  const { data: pending } =
    id && config && mode === "required"
      ? await createServiceSupabase()
          .from("audience_age_checks")
          .select("user_id, provider_session")
          .eq("id", id)
          .gt("expires_at", new Date().toISOString())
          .is("verified_at", null)
          .maybeSingle()
      : { data: null };
  const retryUrl =
    pending?.provider_session && pending.user_id === (user?.id ?? null)
      ? "/aviso-18/retorno?sessionId=" + pending.provider_session
      : null;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="mb-10">
        <Logo />
      </div>
      <main
        id="conteudo"
        className="w-full max-w-lg rounded-lg border border-border bg-surface-alt p-[clamp(1rem,5vw,2.5rem)] text-center shadow-glow-sm"
      >
        <span className="mx-auto grid size-16 place-items-center rounded-full border-2 border-accent text-accent-text shadow-glow-sm">
          <span className="type-feature-title">18+</span>
        </span>
        <h1 className="mt-6 type-heading text-ink">Conteúdo para maiores de 18 anos</h1>
        {mode === "off" ? (
          <>
            <p className="mt-3 type-body text-ink-muted">
              A SecretFans reúne conteúdo adulto. Confirme que você tem 18 anos ou mais e que esse
              conteúdo é permitido onde você está.
            </p>
            <form
              action={confirmAgeAction}
              className="mt-8 flex flex-col gap-3 sm:flex-row-reverse"
            >
              <input type="hidden" name="next" value={safeAgeReturn(next, "/")} />
              <button type="submit" className={buttonClasses("primary", "md", true)}>
                Tenho 18 anos ou mais
              </button>
              <Link href="/" className={buttonClasses("secondary", "md", true)}>
                Voltar ao início
              </Link>
            </form>
          </>
        ) : (
          <>
            <p className="mt-3 type-body text-ink-muted">
              A Yoti verifica se você tem 18 anos completos ou mais usando um documento oficial.
              Você apresenta o documento à Yoti. A SecretFans recebe o resultado da verificação.
            </p>
            {status && Object.hasOwn(messages, status) && (
              <p role="status" className="mt-4 type-body text-ink">
                {messages[status]}
              </p>
            )}
            <div className="mt-8 flex flex-col gap-3">
              {mode === "verified" || proof ? (
                <Link href={destination} className={buttonClasses("primary", "md", true)}>
                  Continuar
                </Link>
              ) : retryUrl ? (
                <a href={retryUrl} className={buttonClasses("primary", "md", true)}>
                  Consultar resultado
                </a>
              ) : mode === "required" && config ? (
                <form action={startAgeVerificationAction}>
                  <input type="hidden" name="next" value={destination} />
                  <button type="submit" className={buttonClasses("primary", "md", true)}>
                    {user ? "Verificar minha idade" : "Verificar idade para criar conta"}
                  </button>
                </form>
              ) : (
                <p role="status" className="type-body text-ink">
                  {messages.indisponivel}
                </p>
              )}
              {!user && (
                <Link href="/entrar" className={buttonClasses("secondary", "md", true)}>
                  Já tenho conta
                </Link>
              )}
              <a
                href="mailto:contato@secretfans.app.br"
                className="type-body text-accent-text underline"
              >
                Pedir ajuda ou contestar um resultado
              </a>
              <a
                href="https://www.yoti.com/privacy/age-verification/pt-br/"
                className="type-caption text-accent-text underline"
              >
                Privacidade da Yoti
              </a>
            </div>
          </>
        )}
        <nav
          aria-label="Documentos legais"
          className="mt-6 flex flex-wrap justify-center gap-4 type-caption"
        >
          <Link href="/termos" className="text-accent-text underline">
            Termos de uso
          </Link>
          <Link href="/privacidade" className="text-accent-text underline">
            Política de privacidade
          </Link>
        </nav>
      </main>
    </div>
  );
}
