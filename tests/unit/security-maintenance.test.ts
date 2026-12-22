import { expect, it, vi } from "vitest";
import { newDomains } from "../../src/server/security/domainCandidates";
import baseline from "../../src/features/identity/disposable-domains.json";
import { POST, GET } from "../../src/app/api/cron/security/route";

const { rpc, remove } = vi.hoisted(() => ({ rpc: vi.fn(), remove: vi.fn() }));
vi.mock("@/server/auth/supabase", () => ({
  createServiceSupabase: () => ({ rpc, storage: { from: () => ({ remove }) } }),
}));
vi.mock("@/lib/env.server", () => ({ serverEnv: () => ({ CRON_SECRET: "test" }) }));
vi.mock("@/server/security/signals", () => ({ signal: vi.fn() }));

it("rejects incomplete lists and keeps protected domains out of review", () => {
  expect(() => newDomains("gmail.com")).toThrow();
  expect(
    newDomains(
      [
        ...baseline,
        "gmail.com",
        "sub.guerrillamailblock.com",
        "new-mail-test.invalid",
        "bad..com",
      ].join("\n"),
    ),
  ).toEqual(["new-mail-test.invalid"]);
});

it("refuses anonymous maintenance and deletion", async () => {
  const request = new Request("https://example.com");
  expect((await GET(request)).status).toBe(401);
  expect((await POST(request)).status).toBe(401);
  expect(rpc).not.toHaveBeenCalled();
});

it("deletes only the exact paths granted and refuses a replay", async () => {
  const path = "12345678-1234-1234-1234-123456789012/test.png";
  const request = new Request("https://example.com?path=other", {
    headers: { authorization: "Bearer " + "a".repeat(64) },
  });
  rpc
    .mockResolvedValueOnce({ data: [{ path }] })
    .mockResolvedValueOnce({ data: 0 })
    .mockResolvedValueOnce({ data: [] });
  remove.mockResolvedValueOnce({ data: [{}] });
  expect((await POST(request)).status).toBe(200);
  expect(remove).toHaveBeenCalledWith([path]);
  expect((await POST(request)).status).toBe(403);
  expect(remove).toHaveBeenCalledTimes(1);
});
