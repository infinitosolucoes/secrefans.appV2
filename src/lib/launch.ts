/** Esta branch começa com recursos pagos desligados, inclusive sem configuração na Vercel. */
export const PAID_FEATURES_ENABLED = process.env.NEXT_PUBLIC_PAID_FEATURES_ENABLED === "true";

const paidPaths = [
  "/assinaturas",
  "/biblioteca",
  "/carteira",
  "/checkout",
  "/pacotes",
  "/pedido",
  "/mensagens/massa",
  "/estudio/comissao",
  "/estudio/extrato",
  "/estudio/financeiro",
  "/estudio/pacotes",
  "/estudio/recebimentos",
  "/estudio/vendas",
  "/super-admin/comissoes",
  "/super-admin/financeiro",
  "/super-admin/saques",
];

export function isPaidPath(path: string): boolean {
  return paidPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
