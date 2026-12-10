export const SUPPORT_PATH = "/mensagens/suporte";
export const SUPPORT_INBOX_PATH = "/super-admin/comunicados/suporte";
export const SUPPORT_PAGE_SIZE = 30;

export function supportPage(value?: string) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 && page <= 1_000_000 ? page : 1;
}
