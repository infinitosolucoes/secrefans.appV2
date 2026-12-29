export const SUPPORT_PATH = "/mensagens/suporte";
export const SUPPORT_INBOX_PATH = "/super-admin/comunicados/suporte";
export const SUPPORT_PAGE_SIZE = 30;

export function inboxVersion(
  rows: { user_id: string; updated_at: string; awaiting_reply: boolean }[],
  counts?: { todas: number; equipe: number; sofia: number; pendentes: number },
) {
  return JSON.stringify([
    counts && [counts.todas, counts.equipe, counts.sofia, counts.pendentes],
    rows.map((row) => [row.user_id, row.updated_at, row.awaiting_reply]),
  ]);
}

export function supportPage(value?: string) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 && page <= 1_000_000 ? page : 1;
}
