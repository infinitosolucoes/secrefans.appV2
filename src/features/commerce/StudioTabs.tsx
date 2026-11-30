import { LinkTabs } from "@/components/ui";

/** Subpáginas do Financeiro (a navegação principal do Studio fica na sidebar). */
const TABS = [
  { href: "/estudio/financeiro", label: "Financeiro" },
  { href: "/estudio/vendas", label: "Vendas e planos" },
  { href: "/estudio/extrato", label: "Extrato" },
  { href: "/estudio/recebimentos", label: "Recebimentos" },
];

export function StudioTabs({ active }: { active: (typeof TABS)[number]["href"] }) {
  return (
    <div className="mb-6">
      <LinkTabs items={TABS} active={active} />
    </div>
  );
}
