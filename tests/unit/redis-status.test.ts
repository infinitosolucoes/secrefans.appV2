import { describe, expect, it, vi } from "vitest";
import { probeRedis } from "@/server/security/rateLimit";

vi.mock("next/headers", () => ({ headers: vi.fn() }));

describe("diagnóstico do Redis", () => {
  const cfg = { url: "https://redis.example", token: "secret" };

  it("detecta configuração ausente", async () => {
    expect(await probeRedis(null)).toBe("config");
  });

  it.each([
    [401, "auth"],
    [403, "auth"],
    [429, "quota"],
    [503, "unavailable"],
    [504, "timeout"],
  ] as const)("classifica HTTP %s", async (status, reason) => {
    expect(
      await probeRedis({ ...cfg, fetchImpl: async () => new Response(null, { status }) }),
    ).toBe(reason);
  });

  it("separa timeout, rede e resposta inválida e detecta recuperação", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new DOMException("secret", "TimeoutError"))
      .mockRejectedValueOnce(new TypeError("secret"))
      .mockResolvedValueOnce(new Response("invalid"))
      .mockResolvedValueOnce(Response.json([{ result: 1 }, { error: "NOPERM secret" }]))
      .mockResolvedValueOnce(Response.json([{ result: 1 }, { result: 1 }]));
    for (const reason of ["timeout", "network", "response", "auth", null])
      expect(await probeRedis({ ...cfg, fetchImpl })).toBe(reason);
    const commands = JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body));
    expect(commands[0][1]).toMatch(/^rl:health:admin:/);
    expect(commands[1]).toEqual(["PEXPIRE", commands[0][1], "60000"]);
  });
});
