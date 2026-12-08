import { describe, expect, it, vi } from "vitest";
import { authorizedMediaUrls, openMediaTicket } from "@/server/age-verification/media";

vi.mock("@/lib/env.server", () => ({
  serverEnv: () => ({ SUPABASE_SERVICE_ROLE_KEY: "chave-local-de-teste" }),
}));
vi.mock("@/server/auth/supabase", () => ({ createServiceSupabase: vi.fn() }));

const viewer = "10000000-0000-4000-8000-000000000001";
const owner = "10000000-0000-4000-8000-000000000002";
const path = owner + "/imagem.webp";
const client = (ageState: string) =>
  ({
    rpc: async () => ({ data: ageState }),
    auth: { getUser: async () => ({ data: { user: { id: viewer } } }) },
  }) as unknown as Parameters<typeof authorizedMediaUrls>[0];

describe("links de mídia com verificação ativa", () => {
  it("vincula o link à conta verificada e à validade de emissão", async () => {
    vi.useFakeTimers();
    try {
      const url = (await authorizedMediaUrls(client("verified"), [path], 60)).get(path)!;
      expect(url).toMatch(/^\/api\/midia\//);
      const ticket = url.split("/").at(-1)!;
      expect(openMediaTicket(ticket, viewer)).toBe(path);
      expect(openMediaTicket(ticket, owner)).toBeNull();
      vi.advanceTimersByTime(60_000);
      expect(openMediaTicket(ticket, viewer)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it("não emite link para conta sem verificação", async () => {
    expect(await authorizedMediaUrls(client("required"), [path], 60)).toEqual(new Map());
  });
});
