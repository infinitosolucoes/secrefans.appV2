import { beforeEach, describe, expect, it, vi } from "vitest";
import { afterCreation, automaticBatch, PAGE_SIZE } from "@/lib/pagination";
import { getCreatorPosts, getRecentPosts } from "@/features/content/queries";
import { getNotifications } from "@/features/notifications/queries";

const client = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/server/auth/supabase", () => ({ createServerSupabase: async () => client }));
vi.mock("@/server/age-verification/media", () => ({ authorizedMediaUrls: vi.fn() }));

const at = "2026-07-15T16:10:12.431123+00:00";

function fixture(count: number) {
  const data = Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    published_at: at,
    media_count: 1,
    video_count: 1,
    unlocked: false,
  }));
  const query = {
    data,
    error: null,
    select: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
  };
  client.from.mockReturnValue(query);
  return query;
}

describe("carregamento progressivo", () => {
  beforeEach(() => vi.clearAllMocks());
  it("pausa após cada grupo de 24 resultados", () => {
    expect(PAGE_SIZE).toBe(8);
    expect([1, 2, 3, 4, 5, 6].map(automaticBatch)).toEqual([true, true, false, true, true, false]);
  });
  it("mantém o desempate por id em ambas as direções", () => {
    expect(afterCreation({ at, id: 9 })).toBe(
      `created_at.lt.${at},and(created_at.eq.${at},id.gt.9)`,
    );
    expect(afterCreation({ at, id: "a" }, true)).toBe(
      `created_at.gt.${at},and(created_at.eq.${at},id.gt.a)`,
    );
  });
  it("busca apenas um item extra no perfil, sem preparar a mídia dele", async () => {
    const query = fixture(9);
    query.data[8]!.unlocked = true;
    const { posts, next } = await getCreatorPosts("criador", true);
    expect(query.limit).toHaveBeenCalledWith(9);
    expect(query.gt).toHaveBeenCalledWith("media_count", 0);
    expect(query.eq).toHaveBeenCalledWith("creator_id", "criador");
    expect(posts).toHaveLength(8);
    expect(next).toEqual({ at, id: "8" });
    expect(client.rpc).not.toHaveBeenCalled();
  });
  it("avança no filtro de fotos mesmo que o lote contenha só vídeos", async () => {
    fixture(9);
    expect(await getRecentPosts("fotos")).toEqual({ posts: [], next: { at, id: "8" } });
  });
  it("encerra o perfil quando restam exatamente oito publicações", async () => {
    const query = fixture(8);
    const { next } = await getCreatorPosts("criador", false, { at, id: "anterior" });
    expect(next).toBeUndefined();
    expect(query.or).toHaveBeenCalledWith(
      `published_at.lt.${at},and(published_at.eq.${at},id.gt.anterior)`,
    );
  });
  it("sinaliza falhas de consulta para permitir nova tentativa", async () => {
    const query = fixture(0);
    Object.assign(query, { error: new Error("indisponível") });
    await expect(getNotifications(9, { at, id: 12 })).rejects.toThrow("indisponível");
    expect(query.or).toHaveBeenCalledWith(afterCreation({ at, id: 12 }));
  });
});
