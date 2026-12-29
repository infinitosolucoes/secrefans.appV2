import { PAGE_SIZE, type Position } from "@/lib/pagination";
export { PAGE_SIZE, type Position };
export type Cursor = { creator?: Position; platform?: Position };

// Only server-side positions from the preceding database result.
export function after({ at, id }: Position) {
  return `published_at.lt.${at},and(published_at.eq.${at},id.gt.${id})`;
}

// Preserve sub-millisecond precision when merging the two ordered Postgres results.
function micros(at: string) {
  const fraction = at.match(/\.(\d+)/)?.[1] ?? "";
  return Date.parse(at) * 1000 + Number(fraction.padEnd(6, "0").slice(3, 6));
}

export function planBatch(
  creators: { id: string; publishedAt: string | null }[],
  platform: { id: string; published_at: string }[],
  cursor: Cursor = {},
) {
  const candidates = [
    ...creators.map(({ id, publishedAt }, index) => ({
      kind: "creator" as const,
      index,
      id,
      at: publishedAt!,
    })),
    ...platform.map(({ id, published_at }, index) => ({
      kind: "platform" as const,
      index,
      id,
      at: published_at,
    })),
  ];
  // Stable sort keeps each source's id ordering and gives creators priority on ties.
  const items = candidates.sort((a, b) => micros(b.at) - micros(a.at)).slice(0, PAGE_SIZE);
  const next = { ...cursor };
  const counts = { creator: 0, platform: 0 };
  for (const { kind, id, at } of items) {
    next[kind] = { id, at };
    counts[kind]++;
  }
  return { items, counts, next, hasMore: candidates.length > PAGE_SIZE };
}
