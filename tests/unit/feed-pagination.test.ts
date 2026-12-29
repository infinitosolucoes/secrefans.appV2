import { describe, it, expect } from "vitest";
import { planBatch, after } from "../../src/features/content/feed-pagination";

describe("paginação do feed", () => {
  const at = "2026-01-01T12:00:00.123456+00:00";
  const creators = Array.from({ length: 9 }, (_, i) => ({ id: String(i), publishedAt: at }));
  const platform = [
    { id: "1", published_at: at },
    { id: "2", published_at: at },
  ];
  it("mantém a posição da fonte que ainda não foi consumida", () => {
    const previous = { platform: { at, id: "0" } };
    const first = planBatch(creators, platform, previous);
    expect(first.hasMore).toBe(true);
    expect(first.counts).toEqual({ creator: 8, platform: 0 });
    expect(first.next).toEqual({ ...previous, creator: { at, id: "7" } });
    expect(after(first.next.creator!)).toBe(
      `published_at.lt.${at},and(published_at.eq.${at},id.gt.7)`,
    );
    const last = planBatch(creators.slice(8), platform, first.next);
    expect(last.items.map((item) => item.id)).toEqual(["8", "1", "2"]);
    expect(last.hasMore).toBe(false);
  });
  it("preserva microssegundos e avança as duas fontes separadamente", () => {
    const first = planBatch(creators, [
      { id: "1", published_at: at.replace("456", "457") },
      platform[1]!,
    ]);
    expect(first.items[0]?.kind).toBe("platform");
    expect(first.next.platform?.id).toBe("1");
    expect(first.next.creator?.id).toBe("6");
    expect(first.hasMore).toBe(true);
  });
  it("não pede outro lote quando não há mais conteúdo", () => {
    expect(planBatch([], []).hasMore).toBe(false);
    expect(planBatch(creators.slice(0, 6), platform).hasMore).toBe(false);
  });
});
