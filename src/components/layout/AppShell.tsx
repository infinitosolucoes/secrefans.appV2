import Link from "next/link";
import { AppVersionLink } from "@/features/releases/AppVersionLink";
import { SofiaLauncher } from "@/features/sofia/SofiaChat";
import { sofiaEnabled } from "@/server/sofia/access";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  Compass,
  Crown,
  Flame,
  House,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  MessageCircle,
  Package,
  Percent,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { SearchPill } from "@/components/ui/brand";
import { cn } from "@/lib/cn";
import { isPaidPath, PAID_FEATURES_ENABLED } from "@/lib/launch";
import { Logo } from "./Logo";
import { ThemeSwitch } from "./ThemeSwitch";
import { signOutAction } from "@/features/identity/actions";
import { switchViewModeAction } from "@/features/identity/view-mode-actions";
import type { SessionUser } from "@/server/auth/session";
import { getUnreadTotal } from "@/features/messages/queries";
import { RealtimeRefresher } from "@/features/messages/RealtimeRefresher";
import { ChatPresence } from "@/features/messages/ChatPresence";
import { getUnreadNotifications } from "@/features/notifications/queries";
import { isFeatureEnabled } from "@/server/feature-flags";

type NavItem = { href: string; label: string; icon: LucideIcon };
const eventsNav = (studio: boolean): NavItem => ({
  href: studio ? "/estudio/eventos" : "/eventos",
  label: "Eventos",
  icon: CalendarDays,
});

/** Visitante: menu do DS (Início, Explorar, Criadores, Assinaturas, Mensagens, Notificações). */
const visitorNav: NavItem[] = [
  { href: "/descobrir", label: "Início", icon: House },
  { href: "/explorar", label: "Explorar", icon: Compass },
  ...(process.env.NEXT_PUBLIC_SHOPPING_ENABLED==="true" ? [{href:"/lojas",label:"Lojas",icon:Package}] : []),
  { href: "/criadores", label: "Criadores", icon: UserRound },
  { href: "/assinaturas", label: "Assinaturas", icon: CalendarCheck },
  { href: "/mensagens", label: "Mensagens", icon: MessageCircle },
  { href: "/notificacoes", label: "Notificações", icon: Bell },
];

/** Logado (fã): Início, Explorar, Feed, Biblioteca, Mensagens, Carteira, Notificações. */
const memberNav: NavItem[] = [
  { href: "/descobrir", label: "Início", icon: House },
  { href: "/explorar", label: "Explorar", icon: Compass },
  ...(process.env.NEXT_PUBLIC_SHOPPING_ENABLED==="true" ? [{href:"/lojas",label:"Lojas",icon:Package}] : []),
  { href: "/inicio", label: "Feed", icon: Flame },
  { href: "/biblioteca", label: "Biblioteca", icon: Package },
  { href: "/mensagens", label: "Mensagens", icon: MessageCircle },
  { href: "/carteira", label: "Carteira", icon: Wallet },
  { href: "/notificacoes", label: "Notificações", icon: Bell },
];

/** Studio do criador: Visão geral, Publicações, Meus Pacotes, Comissão, Financeiro, Mensagens, Meu perfil público. */
const studioNav = (handle: string): NavItem[] => [
  { href: "/estudio", label: "Visão geral", icon: ChartNoAxesColumn },
  { href: "/estudio/publicacoes", label: "Publicações", icon: ImageIcon },
  { href: "/estudio/pacotes", label: "Meus Pacotes", icon: Package },
  { href: "/estudio/comissao", label: "Comissão", icon: Percent },
  { href: "/estudio/financeiro", label: "Financeiro", icon: Wallet },
  { href: "/mensagens", label: "Mensagens", icon: MessageCircle },
  { href: `/${handle}`, label: "Meu perfil público", icon: UserRound },
];

const navFor = (user: SessionUser | null) =>
  (user ? memberNav : visitorNav).filter((item) => PAID_FEATURES_ENABLED || !isPaidPath(item.href));
const findNav = (items: NavItem[], href: string) => items.find((i) => i.href === href)!;

const topLinks = [
  { href: "/inicio", label: "Início" },
  { href: "/explorar", label: "Explorar" },
  { href: "/criar-conta?perfil=criador", label: "Seja criador", visitorOnly: true },
];

/** Rotas do Studio (sidebar e topbar próprios). */
export const isStudioPath = (path?: string) => Boolean(path?.startsWith("/estudio"));

/** Alternância criador/fã (só Super Admin que também é criador). Segmentado com as duas opções. */
function ViewModeSwitch({ mode }: { mode: "criador" | "fa" }) {
  return (
    <form
      action={switchViewModeAction}
      className="hidden items-center rounded-pill border border-border bg-surface-alt p-0.5 sm:flex"
      aria-label="Ver o site como"
    >
      {(
        [
          { value: "criador", label: "Criador" },
          { value: "fa", label: "Fã" },
        ] as const
      ).map((o) => (
        <button
          key={o.value}
          type="submit"
          name="mode"
          value={o.value}
          aria-pressed={mode === o.value}
          className={cn(
            "h-8 rounded-pill px-3 type-caption font-semibold transition",
            mode === o.value ? "bg-rosa-profundo text-on-accent" : "text-ink-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </form>
  );
}

const initialsOf = (name: string) =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("") || "?";

/** Rótulo do papel ao lado do avatar: Fã, Criador ou Admin. */
const roleLabel = (user: SessionUser, area: "app" | "studio" | "admin") =>
  area === "admin" ? "Admin" : user.roles.includes("creator") ? "Criador" : "Fã";

/** Avatar em monograma (degradê rosa) + papel, que abre o menu da conta. Sem JS (details). */
function AccountMenu({ user, area }: { user: SessionUser; area: "app" | "studio" | "admin" }) {
  const name = user.displayName || user.handle;
  const isCreator = user.roles.includes("creator") || user.creatorIntent;
  const itemCls =
    "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left type-label text-ink hover:bg-surface";
  return (
    <details className="group relative">
      <summary
        aria-label="Menu da conta"
        className="flex cursor-pointer list-none items-center gap-3 rounded-pill py-1 pr-1 pl-1 marker:hidden [&::-webkit-details-marker]:hidden"
      >
        <span
          aria-hidden
          className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-rosa-claro to-rosa-profundo type-label font-bold text-on-accent"
        >
          {initialsOf(name)}
        </span>
        <span className="hidden type-label font-bold text-ink sm:inline">
          {roleLabel(user, area)}
        </span>
      </summary>
      <div className="absolute right-0 z-40 mt-2 max-h-[calc(100dvh-6rem)] w-60 overflow-y-auto overscroll-contain rounded-lg border border-border bg-surface-alt p-2 shadow-glow-sm claro:bg-surface claro:shadow-elevated">
        <p className="truncate px-3 py-2 type-caption text-ink-muted">@{user.handle}</p>
        {process.env.NEXT_PUBLIC_SHOPPING_ENABLED==="true" && <Link href="/empresa" className={itemCls}><Package className="size-4"/> Área empresarial</Link>}
        {process.env.NEXT_PUBLIC_SHOPPING_ENABLED==="true" && <Link href="/lojas" className={itemCls}><Package className="size-4"/> Lojas e cupons</Link>}
        <Link href="/conta/perfil" className={itemCls}>
          <UserRound className="size-4" aria-hidden /> Meu perfil
        </Link>
        <Link href="/conta/seguranca" className={itemCls}>
          <ShieldCheck className="size-4" aria-hidden /> Segurança
        </Link>
        {area !== "studio" && (
          <Link href={isCreator ? "/estudio" : "/estudio/verificacao"} className={itemCls}>
            <Sparkles className="size-4" aria-hidden />
            {isCreator ? "Creator Studio" : "Quero ser criador"}
          </Link>
        )}
        {user.isStaff && area !== "admin" && (
          <Link href="/super-admin" className={itemCls}>
            <ShieldCheck className="size-4" aria-hidden /> Administração
          </Link>
        )}
        <div className="mt-1 border-t border-border py-1">
          <ThemeSwitch inline />
        </div>
        <form action={signOutAction}>
          <button type="submit" className={itemCls}>
            <LogOut className="size-4" aria-hidden /> Sair
          </button>
        </form>
      </div>
    </details>
  );
}

/** Pílula pequena ao lado do logo: "Studio" ou "Super admin". */
const AreaPill = ({ children }: { children: React.ReactNode }) => (
  <span className="hidden h-8 shrink-0 items-center whitespace-nowrap rounded-pill border border-accent px-3.5 xl:inline-flex type-caption font-bold text-accent-text">
    {children}
  </span>
);

/** Topbar do DS: logo, busca em pílula, links, Entrar/Criar conta (visitante) ou sino + conta (logado). */
export function Topbar({
  user,
  active,
  area = "app",
  unreadNotifications = 0,
}: {
  user: SessionUser | null;
  active?: string;
  area?: "app" | "studio" | "admin";
  unreadNotifications?: number;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur claro:bg-surface">
      <div className="flex h-[73px] items-center gap-2 px-3 sm:gap-3 sm:px-4 xl:gap-6 xl:px-7 claro:h-16">
        <Logo variant="responsive" />
        {area === "studio" && <AreaPill>Studio</AreaPill>}
        {area === "admin" && <AreaPill>Super admin</AreaPill>}
        <SearchPill className={cn("hidden min-w-0 md:block", user ? "max-w-[473px]" : "max-w-[460px]")} />
        {!user && (
          <nav aria-label="Atalhos" className="ml-auto hidden items-center gap-5 whitespace-nowrap xl:flex">
            {topLinks.map((l) => {
              const href = l.href === "/inicio" ? "/descobrir" : l.href;
              const isActive = active === href;
              return (
                <Link
                  key={l.href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 type-label font-semibold underline-offset-[10px]",
                    isActive
                      ? "text-accent-text underline decoration-2"
                      : "text-ink hover:text-accent-text",
                  )}
                >
                  {l.href === "/descobrir" && <House className="size-4" aria-hidden />}
                  {l.href === "/explorar" && <Compass className="size-4" aria-hidden />}
                  {l.href.startsWith("/criar-conta") && <Crown className="size-4" aria-hidden />}
                  {l.label}
                </Link>
              );
            })}
          </nav>
        )}
        <div className={cn("flex shrink-0 items-center gap-1.5 sm:gap-3", user ? "ml-auto" : "ml-auto xl:ml-0")}>
          <Link
            href="/explorar"
            className="grid size-11 place-items-center rounded-pill text-ink hover:bg-surface-alt md:hidden"
            aria-label="Buscar"
          >
            <Search className="size-5" aria-hidden />
          </Link>
          {user ? (
            <>
              {user.canSwitchView && <ViewModeSwitch mode={user.viewMode} />}
              {area === "admin" && (
                <span className="hidden items-center gap-1.5 rounded-pill border border-success px-3 py-1 type-caption font-semibold text-success xl:inline-flex">
                  <KeyRound className="size-3.5" aria-hidden />
                  MFA ativo
                </span>
              )}
              <Link
                href="/notificacoes"
                aria-label={
                  unreadNotifications > 0
                    ? `Notificações, ${unreadNotifications} não lidas`
                    : "Notificações"
                }
                className="relative grid size-11 place-items-center rounded-full border border-border text-ink hover:border-accent"
              >
                <Bell className="size-5" aria-hidden />
                {unreadNotifications > 0 && (
                  <span
                    aria-hidden
                    className="absolute top-2 right-2.5 size-2.5 rounded-full bg-accent shadow-glow-sm"
                  />
                )}
              </Link>
              <AccountMenu user={user} area={area} />
            </>
          ) : (
            <>
              {/* No mobile, "Entrar" fica na navegação inferior. */}
              <span className="hidden sm:contents">
                <Link
                  href="/entrar"
                  className="inline-flex h-12 items-center rounded-pill border border-border bg-surface-alt px-7 type-label font-bold text-ink hover:border-accent"
                >
                  Entrar
                </Link>
              </span>
              <ThemeSwitch />
              <Link
                href="/criar-conta"
                className="inline-flex h-12 items-center rounded-pill bg-rosa-neon px-3 type-label font-bold whitespace-nowrap text-on-accent shadow-glow-sm hover:brightness-110 max-[360px]:px-2 sm:px-7 claro:bg-accent"
              >
                Criar conta
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Card "Seja um criador" da sidebar: centralizado, coroa, texto curto e "Saiba mais →". */
export function BecomeCreatorCard({ user }: { user: SessionUser | null }) {
  return (
    <div className="rounded-lg border border-border bg-surface-alt px-4 py-5 text-center claro:border-accent-soft claro:bg-accent-soft">
      <Crown className="mx-auto mb-3 size-8 text-accent" aria-hidden strokeWidth={1.6} />
      <p className="type-feature-title text-ink">Seja um criador</p>
      <p className="mx-auto mt-1 max-w-[180px] type-label font-normal text-ink-muted">
        {PAID_FEATURES_ENABLED
          ? "Monetize seu conteúdo com liberdade."
          : "Compartilhe seu conteúdo com liberdade."}
      </p>
      <Link
        href={user ? "/estudio/verificacao" : "/criar-conta?perfil=criador"}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-pill border border-accent type-label font-bold text-ink hover:bg-surface"
      >
        <ArrowRight className="size-4" aria-hidden />
        Saiba mais
      </Link>
    </div>
  );
}

/** Sidebar do DS (250px, filete à direita). Ativo em surface-alt + radius-md, ícone em accent. */
export function Sidebar({
  user,
  active,
  area = "app",
  unread = 0,
  unreadNotifications = 0,
  showEvents = false,
}: {
  user: SessionUser | null;
  active?: string;
  area?: "app" | "studio";
  unread?: number;
  unreadNotifications?: number;
  showEvents?: boolean;
}) {
  const studio = area === "studio" && user;
  const items = studio
    ? studioNav(user.handle).filter((item) => PAID_FEATURES_ENABLED || !isPaidPath(item.href))
    : navFor(user);
  if (showEvents) items.splice(studio ? 3 : 2, 0, eventsNav(Boolean(studio)));
  if (!studio && user && (user.roles.includes("creator") || user.creatorIntent)) {
    items.push({ href: "/estudio", label: "Creator Studio", icon: Sparkles });
  }
  const isCreator = user?.roles.includes("creator") ?? false;
  return (
    <aside
      className="hidden w-[clamp(13rem,21vw,15.625rem)] shrink-0 border-r border-border/50 px-2 py-6 md:block xl:px-4 claro:border-transparent"
      aria-label="Navegação principal"
    >
      <div className="sticky top-24 flex max-h-[calc(100dvh-7rem)] flex-col gap-1 overflow-y-auto px-1 pb-3 [scrollbar-width:thin]">
        <nav aria-label="Seções" className="flex flex-col gap-1">
          {items.map(({ href, label, icon: Icon }) => {
            const isActive = active === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-3 type-label xl:gap-3 xl:px-3",
                  isActive
                    ? "bg-surface-alt font-bold text-ink claro:bg-accent-soft claro:text-accent-soft-text"
                    : "text-ink-muted hover:bg-surface-alt hover:text-ink",
                )}
              >
                <Icon
                  className={cn("size-5 shrink-0", isActive ? "text-accent" : "text-ink-muted")}
                  aria-hidden
                />
                {label}
                {href === "/mensagens" && <UnreadBadge count={unread} />}
                {href === "/notificacoes" && (
                  <UnreadBadge count={unreadNotifications} label="notificações" />
                )}
              </Link>
            );
          })}
        </nav>
        {studio ? (
          <div className="mt-5 flex flex-col gap-3">
            <Link
              href="/estudio/publicar"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-pill bg-rosa-profundo type-label font-bold text-on-accent shadow-glow-sm hover:brightness-110"
            >
              <Plus className="size-4" aria-hidden />
              Nova publicação
            </Link>
            {PAID_FEATURES_ENABLED && (
              <Link
                href="/estudio/pacotes/novo"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-pill border border-border bg-surface-alt type-label font-bold text-ink hover:border-accent"
              >
                <Package className="size-4" aria-hidden />
                Novo pacote
              </Link>
            )}
          </div>
        ) : user?.roles.includes("creator") ? (
          <div className="mt-5 hidden claro:block">
            <Link href="/estudio/publicar" className={buttonClasses("primary", "md", true)}>
              <Plus className="size-4" aria-hidden /> Publicar
            </Link>
          </div>
        ) : (
          !isCreator && (
            <div className={cn("mt-5", active === "/inicio" && "claro:hidden")}>
              <BecomeCreatorCard user={user} />
            </div>
          )
        )}
        <div className="mt-4 px-4">
          <AppVersionLink />
        </div>
      </div>
    </aside>
  );
}

/** Navegação inferior no mobile. Criadores veem o Estúdio no lugar de Notificações. */
function BottomNav({
  user,
  active,
  unread = 0,
  unreadNotifications = 0,
  showEvents = false,
}: {
  user: SessionUser | null;
  active?: string;
  unread?: number;
  unreadNotifications?: number;
  showEvents?: boolean;
}) {
  const showStudio = user && (user.roles.includes("creator") || user.creatorIntent);
  const nav = navFor(user);
  const studioEvents = Boolean(user?.roles.includes("creator") && isStudioPath(active));
  const notifications = findNav(nav, "/notificacoes");
  const items: NavItem[] = [
    user ? findNav(nav, "/inicio") : findNav(nav, "/descobrir"),
    findNav(nav, "/explorar"),
    ...(showEvents ? [eventsNav(studioEvents)] : []),
    findNav(nav, "/mensagens"),
    showStudio
      ? { href: "/estudio", label: "Estúdio", icon: Sparkles }
      : { ...notifications, label: showEvents ? "Alertas" : notifications.label },
    user
      ? { href: "/conta/perfil", label: "Perfil", icon: UserRound }
      : { href: "/entrar", label: "Entrar", icon: UserRound },
  ];
  const isOn = (href: string) =>
    href === "/estudio"
      ? isStudioPath(active) && !(showEvents && active === "/estudio/eventos")
      : active === href;
  return (
    <nav
      aria-label="Navegação"
      className="mobile-nav fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex justify-evenly px-1">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href} className="min-w-11 grow">
            <Link
              href={href}
              aria-current={isOn(href) ? "page" : undefined}
              className={cn(
                "relative flex min-h-14 flex-col items-center justify-center gap-1 px-0.5 text-center type-caption",
                isOn(href) ? "text-accent-text" : "text-ink-muted",
              )}
            >
              <Icon className="size-5" aria-hidden />
              <span className={cn("max-sm:text-[11px]",showEvents && "max-[380px]:text-[10px]")}>{label}</span>
              {href === "/mensagens" && <UnreadBadge count={unread} compact />}
              {href === "/notificacoes" && (
                <UnreadBadge count={unreadNotifications} compact label="notificações" />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Selo de mensagens não lidas no item "Mensagens". */
function UnreadBadge({
  count,
  compact = false,
  label = "mensagens",
}: {
  count: number;
  compact?: boolean;
  label?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-pill bg-accent font-bold text-white",
        compact
          ? "absolute -top-1 right-1/4 h-4 min-w-4 px-1 text-[10px]"
          : "ml-auto h-5 min-w-5 px-1.5 type-caption",
      )}
      aria-label={`${count} ${label} não lidas`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * Casca das telas com topbar + sidebar de largura total (canvas "Telas MVP"). Em /estudio/*
 * a topbar ganha a pílula "Studio" e a sidebar troca para o menu do criador.
 */
export async function AppShell({
  user,
  active,
  chatContacts,
  activeContact,
  children,
}: {
  user: SessionUser | null;
  active?: string;
  chatContacts?: string[];
  activeContact?: string;
  children: React.ReactNode;
}) {
  const [unread, unreadNotifications, showEvents] = await Promise.all([
    user ? getUnreadTotal(user.id).catch(() => 0) : 0,
    user ? getUnreadNotifications().catch(() => 0) : 0,
    isFeatureEnabled("events_enabled"),
  ]);
  const area = user?.roles.includes("creator") && isStudioPath(active) ? "studio" : "app";
  const showSofia = user?.status === "active" &&
    user.roles.some((role) => role === "fan" || role === "creator") &&
    (!user.hasMfaFactor || user.aal === "aal2") &&
    active !== "/estudio/sofia" && !active?.startsWith("/mensagens");
  return (
    <>
      {user && <RealtimeRefresher userId={user.id} inChat={active === "/mensagens"} />}
      <Topbar user={user} active={active} area={area} unreadNotifications={unreadNotifications} />
      <div className="flex min-h-[calc(100dvh-73px)] claro:min-h-[calc(100dvh-64px)] claro:bg-surface-alt">
        <Sidebar
          user={user}
          active={active}
          area={area}
          unread={unread}
          unreadNotifications={unreadNotifications}
          showEvents={showEvents}
        />
        <main id="conteudo" className={cn("page-inset flex-1",showSofia ? "pb-[calc(9rem+env(safe-area-inset-bottom))] md:pb-24" : "pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12")}>
          <div className="@container/page mx-auto max-w-[1240px]">
            {user ? (
              <ChatPresence key={user.id} contacts={chatContacts} activeContact={activeContact}>
                {children}
              </ChatPresence>
            ) : children}
          </div>
        </main>
      </div>
      <BottomNav
        user={user}
        active={active}
        unread={unread}
        unreadNotifications={unreadNotifications}
        showEvents={showEvents}
      />
      {showSofia && <SofiaLauncher fan={area !== "studio"} enabled={await sofiaEnabled()} />}
    </>
  );
}

/**
 * Login/cadastro em duas colunas (canvas Auth.dc.html): marca à esquerda, formulário à direita
 * com abas Entrar / Criar conta. No mobile a coluna da marca vira um cabeçalho compacto.
 */
export function AuthSplitLayout({
  mode,
  title,
  query = "",
  children,
}: {
  mode: "entrar" | "criar-conta";
  title: string;
  query?: string;
  children: React.ReactNode;
}) {
  const tabs = [
    { href: `/entrar${query}`, label: "Entrar", active: mode === "entrar" },
    { href: `/criar-conta${query}`, label: "Criar conta", active: mode === "criar-conta" },
  ];
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <section className="relative flex min-w-0 flex-col md:flex-[1_1_520px] justify-between gap-10 overflow-hidden border-b border-border bg-[radial-gradient(60%_70%_at_60%_45%,color-mix(in_srgb,var(--rosa-neon)_30%,transparent),transparent_70%)] px-4 py-4 md:border-r md:border-b-0 md:px-[clamp(1.5rem,4vw,3.5rem)] md:py-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Logo variant="responsive" />
          <ThemeSwitch inline />
        </div>
        <div className="hidden max-w-[520px] flex-col gap-5 md:flex">
          <p className="type-tagline text-ink-muted">Conteúdo • Conexão • Liberdade</p>
          <p className="type-hero-italic-fluid text-ink uppercase [font-size:clamp(2rem,4vw,3.5rem)]">
            Sua imagem é sua marca.{" "}
            <span className="text-accent-text">Seu conteúdo tem valor.</span>
          </p>
          <p className="text-[17px] leading-[26px] text-ink-muted">
            Entre para descobrir criadores, acompanhar publicações e conversar com quem você admira.
          </p>
        </div>
        <p className="hidden origin-left -rotate-[5deg] type-script-fluid text-accent-text md:block">
          O segredo é viver do seu jeito.
        </p>
      </section>
      <section className="flex min-w-0 flex-1 items-center justify-center px-4 py-6 md:flex-[1_1_460px] md:px-6 md:py-10">
        <main id="conteudo" className="flex w-full max-w-[440px] flex-col gap-5">
          <nav
            aria-label="Acesso"
            className="grid grid-cols-2 gap-1.5 rounded-pill border border-border bg-surface-alt p-1.5"
          >
            {tabs.map((t) => (
              <Link
                key={t.label}
                href={t.href}
                aria-current={t.active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center justify-center rounded-pill type-label font-bold",
                  t.active
                    ? "bg-rosa-profundo text-on-accent shadow-glow-sm"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <h1 className="text-[26px] leading-8 font-extrabold text-ink">{title}</h1>
          {children}
        </main>
      </section>
    </div>
  );
}

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        <Logo />
        <ThemeSwitch inline />
      </div>
      <main
        id="conteudo"
        className="w-full max-w-md rounded-lg border border-border bg-surface-alt p-[clamp(1rem,5vw,2.5rem)] shadow-glow-sm"
      >
        <h1 className="type-heading text-ink">{title}</h1>
        {subtitle && <p className="mt-1 type-body text-ink-muted">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </main>
      <p className="mt-6 text-center type-tagline text-ink-muted">Conteúdo • Conexão • Liberdade</p>
    </div>
  );
}
