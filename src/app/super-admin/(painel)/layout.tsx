import Link from "next/link";
import {
  ClipboardCheck,
  Flag,
  Banknote,
  Landmark,
  LayoutDashboard,
  Megaphone,
  MessagesSquare,
  Percent,
  ScrollText,
  Rocket,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Topbar } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui";
import { requireStaffMfa } from "@/server/auth/session";
import { hasPermission, ROLE_LABELS } from "@/server/authorization/roles";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaffMfa();
  const nav = [
    {href:"/super-admin/publicidade",label:"Publicidade e lojas",icon:Megaphone,show:process.env.NEXT_PUBLIC_SHOPPING_ENABLED==="true" && user.roles.includes("super_admin")},
    { href: "/super-admin", label: "Visão global", icon: LayoutDashboard, show: true },
    {
      href: "/super-admin/usuarios",
      label: "Usuários",
      icon: Users,
      show: hasPermission(user.roles, "users.read"),
    },
    {
      href: "/super-admin/comunicados/suporte",
      label: "Suporte",
      icon: MessagesSquare,
      show: hasPermission(user.roles, "support.manage"),
    },
    {
      href: "/super-admin/comunicados",
      label: "Comunicados",
      icon: Megaphone,
      show: hasPermission(user.roles, "announcements.send"),
    },
    {
      href: "/super-admin/verificacoes",
      label: "Verificações",
      icon: ClipboardCheck,
      show: hasPermission(user.roles, "verifications.read"),
    },
    {
      href: "/super-admin/comissoes",
      label: "Comissões",
      icon: Percent,
      show: hasPermission(user.roles, "finance.read"),
    },
    {
      href: "/super-admin/financeiro",
      label: "Financeiro",
      icon: Landmark,
      show: hasPermission(user.roles, "finance.read"),
    },
    {
      href: "/super-admin/saques",
      label: "Saques",
      icon: Banknote,
      show: hasPermission(user.roles, "payout.manage"),
    },
    {
      href: "/super-admin/denuncias",
      label: "Denúncias",
      icon: Flag,
      show: hasPermission(user.roles, "reports.read"),
    },
    {
      href: "/super-admin/auditoria",
      label: "Auditoria",
      icon: ScrollText,
      show: hasPermission(user.roles, "audit.read"),
    },
    {
      href: "/super-admin/versoes",
      label: "Versões",
      icon: Rocket,
      show: hasPermission(user.roles, "settings.read"),
    },
    {
      href: "/super-admin/configuracoes",
      label: "Configurações",
      icon: Settings,
      show: hasPermission(user.roles, "settings.read"),
    },
    {
      href: "/super-admin/sofia",
      label: "Sofia AI",
      icon: Settings,
      show: user.roles.includes("super_admin"),
    },
    {
      href: "/super-admin/finops",
      label: "FinOps da Sofia",
      icon: Settings,
      show: user.roles.includes("super_admin"),
    },
  ].filter((i) => i.show);

  return (
    <>
      <Topbar user={user} area="admin" />
      <div className="flex min-h-[calc(100dvh-73px)] flex-col md:flex-row">
        <aside
          className="shrink-0 border-border/50 px-4 py-4 md:w-[clamp(13rem,21vw,15.625rem)] md:border-r md:py-6"
          aria-label="Administração"
        >
          <nav className="flex gap-1 overflow-x-auto md:sticky md:top-24 md:flex-col">
            {nav.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex shrink-0 items-center gap-2 rounded-md px-2 py-3 type-label text-ink-muted hover:bg-surface-alt hover:text-ink"
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            ))}
          </nav>
          <p className="mt-5 hidden gap-2 rounded-lg border border-border bg-surface-alt p-4 type-caption text-ink-muted md:flex">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            Toda ação administrativa exige motivo e fica registrada na trilha de auditoria.
          </p>
          <div className="mt-4 hidden flex-wrap gap-2 md:flex">
            {user.roles
              .filter((r) => r !== "fan" && r !== "creator")
              .map((r) => (
                <Badge key={r} tone="accent">
                  {ROLE_LABELS[r]}
                </Badge>
              ))}
          </div>
        </aside>
        <main id="conteudo" className="page-inset flex-1">
          <div className="@container/page mx-auto max-w-[1240px]">{children}</div>
        </main>
      </div>
    </>
  );
}
