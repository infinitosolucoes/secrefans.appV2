import { AppShell } from "@/components/layout/AppShell";
import { getSessionUser } from "@/server/auth/session";
import { guard, rates } from "@/features/ads/server";
import { freeAds } from "@/features/ads/billing";
import { Plans, calendar } from "@/features/ads/plans";
import { CampaignForm } from "@/features/ads/CampaignForm";
import { panel, title } from "@/features/ads/ui";
export default async function Advertise() {
  guard();
  const free = freeAds();
  const user = await getSessionUser(),
    list = await rates();
  return (
    <AppShell user={user} active="/anuncie">
      <div className="space-y-7 text-ink">
        <section className={panel + " bg-gradient-to-br from-accent/20 to-transparent md:p-10"}>
          <strong className="text-accent-text">SecretFans Ads</strong>
          <h1 className="max-w-2xl text-4xl font-extrabold tracking-tight md:text-6xl">
            Sua marca no caminho de quem quer descobrir.
          </h1>
          <p>
            {free
              ? "Nesta primeira fase, você pode anunciar e cadastrar lojas e eventos de graça."
              : "Monte sua vitrine gratuita, ofereça cupons e anuncie por período."}{" "}
            Receba visitas no seu site ou WhatsApp.
          </p>
          <a
            className="font-bold text-accent-text"
            href={user ? "/empresa" : "/criar-conta?perfil=empresa"}
          >
            Abrir área empresarial →
          </a>
        </section>
        <CampaignForm free={free} rates={list} bookings={await calendar()} simulate />
        {!free && <h2 className={title}>Planos para sua marca</h2>}
        <Plans rates={list} />
        <details className={panel}>
          <summary>Como funciona a divulgação?</summary>Verificamos a empresa e cada anúncio. Os
          espaços são compartilhados em rotação e não garantem volume de visualizações. Você
          acompanha impressões e cliques no painel. As vendas e a entrega ficam com a loja.
        </details>
      </div>
    </AppShell>
  );
}
