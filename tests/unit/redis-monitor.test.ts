import { afterEach, expect, it, vi } from "vitest";
import { checkRedis } from "@/features/super-admin/redis-action";

const { auth, probe, rpc, abortSignal } = vi.hoisted(() => ({
  auth: vi.fn(),
  probe: vi.fn(),
  rpc: vi.fn(),
  abortSignal: vi.fn(),
}));
vi.mock("@/server/auth/session", () => ({ requireStaffMfa: auth }));
vi.mock("@/server/security/rateLimit", () => ({ probeRedis: probe }));
vi.mock("@/server/auth/supabase", () => ({ createServiceSupabase: () => ({ rpc }) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("exige MFA e permissão de auditoria antes da sondagem", async () => {
  auth.mockRejectedValueOnce(new Error("denied"));
  await expect(checkRedis()).rejects.toThrow("denied");
  expect(auth).toHaveBeenCalledWith("audit.read");
  expect(probe).not.toHaveBeenCalled();
});

it("mostra a recuperação persistida após a falha", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  rpc.mockReturnValue({ abortSignal });
  const recoveredAt = "2026-12-22T16:00:00Z";
  abortSignal.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: recoveredAt });
  probe.mockResolvedValueOnce("timeout").mockResolvedValueOnce(null);
  expect(await checkRedis()).toMatchObject({ reason: "timeout", recoveredAt: null });
  expect(rpc).toHaveBeenCalledWith("sf_redis_observe", { p_reason: "timeout" });
  expect(await checkRedis()).toMatchObject({ reason: null, recoveredAt, history: true });
  expect(rpc).toHaveBeenLastCalledWith("sf_redis_observe", { p_reason: "ok" });
});

it("distingue indisponibilidade do histórico de falha do Redis", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  probe.mockResolvedValue(null);
  rpc.mockReturnValue({ abortSignal });
  abortSignal.mockRejectedValue(new Error("db"));
  expect(await checkRedis()).toMatchObject({ reason: null, history: false });
});

it("não registra sondagens de preview em produção", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  probe.mockResolvedValue("config");
  expect(await checkRedis()).toMatchObject({ reason: "config", history: false });
  expect(rpc).not.toHaveBeenCalled();
});
