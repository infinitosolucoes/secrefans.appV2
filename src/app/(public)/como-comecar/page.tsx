import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { buttonClasses } from "@/components/ui";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import { GETTING_STARTED_PATH, publicPageMetadata } from "@/lib/seo";

const title = "Como criar conta e publicar no SecretFans";
const description =
  "Veja como criar uma conta gratuita no SecretFans, confirmar o e-mail e seguir os passos para publicar fotos e vídeos ou acompanhar criadores.";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata({
    host: (await headers()).get("host"),
    path: GETTING_STARTED_PATH,
    title,
    description,
  });
}

export default function GettingStartedPage() {
  return (
    <>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 md:px-6">
          <Logo />
          <Link href="/entrar" className={buttonClasses("outline", "md")}>
            Entrar
          </Link>
        </div>
      </header>

      <main id="conteudo" className="mx-auto max-w-4xl px-4 pt-12 pb-16 md:px-6 md:pt-18">
        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-ink md:text-5xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl type-body text-ink-muted">
          Escolha uma conta de fã para acompanhar perfis ou uma conta de criador para publicar.
          O cadastro é gratuito e a plataforma é exclusiva para maiores de 18 anos.
        </p>

        <ol className="mt-10 grid gap-4">
          <li className="rounded-lg border border-border bg-surface-alt p-6">
            <h2 className="type-feature-title text-ink">Crie a conta com o e-mail certo</h2>
            <p className="mt-2 type-body text-ink-muted">
              Na tela de cadastro, escolha <strong>Sou fã</strong> ou <strong>Sou criador</strong>.
              Preencha o nome público, o nome de usuário, o e-mail e a senha. Se você fez o
              pré-cadastro, use o mesmo e-mail para que o SecretFans reconheça seu cadastro anterior.
            </p>
          </li>

          <li className="rounded-lg border border-border bg-surface-alt p-6">
            <h2 className="type-feature-title text-ink">Confirme seu e-mail</h2>
            <p className="mt-2 type-body text-ink-muted">
              Abra a mensagem de confirmação do SecretFans e clique no link, de preferência no
              navegador em que você começou o cadastro. Se a mensagem não aparecer na caixa de
              entrada, procure na pasta de spam e confira se o endereço informado está correto.
            </p>
          </li>

          <li className="rounded-lg border border-border bg-surface-alt p-6">
            <h2 className="type-feature-title text-ink">Acompanhe perfis ou publique pelo estúdio</h2>
            <p className="mt-2 type-body text-ink-muted">
              Se você se cadastrou como fã, vá até <strong>Descobrir</strong>, abra um perfil e
              siga o criador para acompanhar suas publicações no feed.
            </p>
            <p className="mt-2 type-body text-ink-muted">
              Se você se cadastrou como criador, envie os documentos solicitados na área de
              verificação do estúdio. Após a aprovação, abra <strong>Nova publicação</strong>,
              adicione sua foto ou vídeo e escreva a legenda. Antes de publicar, confirme que você
              tem os direitos sobre o material e a autorização das pessoas que aparecem nele.
              Use <strong>Salvar rascunho</strong> se quiser terminar depois.
            </p>
          </li>
        </ol>

        <section aria-labelledby="preco" className="mt-8 rounded-lg border border-accent p-6">
          <h2 id="preco" className="type-feature-title text-ink">Quanto custa?</h2>
          <p className="mt-2 type-body text-ink-muted">
            {PAID_FEATURES_ENABLED
              ? "Criar uma conta é grátis. Assinaturas e compras dependem das opções de cada criador."
              : "Você já pode usar a plataforma de graça. Assinaturas, mimos e compras de conteúdo serão liberados em uma próxima etapa."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/criar-conta?perfil=criador" className={buttonClasses("primary", "md")}>
              Criar conta de criador
            </Link>
            <Link href="/criar-conta?perfil=fa" className={buttonClasses("outline", "md")}>
              Criar conta de fã
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <nav aria-label="Rodapé" className="mx-auto flex max-w-4xl flex-wrap gap-5 px-4 py-6 md:px-6">
          <Link className="type-label text-ink-muted hover:underline" href="/">
            Página inicial
          </Link>
          <Link className="type-label text-ink-muted hover:underline" href="/termos">
            Termos de uso
          </Link>
          <Link className="type-label text-ink-muted hover:underline" href="/privacidade">
            Política de privacidade
          </Link>
        </nav>
      </footer>
    </>
  );
}
