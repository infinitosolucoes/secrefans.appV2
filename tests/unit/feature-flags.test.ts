import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const launch = vi.hoisted(() => ({ paid: true }));
const requireStaffMfa = vi.fn(async () => ({ id: "admin" }));

vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  // Sem cache entre chamadas no teste (em produção vale por requisição).
  cache: <T extends (...a: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/launch", () => ({
  get PAID_FEATURES_ENABLED() {
    return launch.paid;
  },
}));
vi.mock("@/server/auth/session", () => ({ requireStaffMfa }));
vi.mock("@/server/auth/supabase", () => ({ createServerSupabase: async () => ({ rpc }) }));

const { featureBlockedMessage, isFeatureEnabled, FEATURE_FLAGS } =
  await import("@/server/feature-flags");
const { setFeatureFlagAction } = await import("@/features/super-admin/flags-actions");

beforeEach(() => {
  launch.paid = true;
  rpc.mockReset();
  requireStaffMfa.mockClear();
});

it("desliga pagamentos e carteiras mesmo quando o banco ligou as flags", async () => {
  launch.paid = false;
  rpc.mockResolvedValue({
    data: { payments_enabled: true, wallets: true, creator_publishing: true },
  });
  expect(await isFeatureEnabled("payments_enabled")).toBe(false);
  expect(await isFeatureEnabled("wallets")).toBe(false);
  expect(await isFeatureEnabled("creator_publishing")).toBe(true);
});

describe("feature flags", () => {
  it("ligada libera; desligada devolve a mensagem da flag", async () => {
    rpc.mockResolvedValue({
      data: { payments_enabled: true, wallets: false, creator_publishing: true },
      error: null,
    });
    expect(await isFeatureEnabled("payments_enabled")).toBe(true);
    expect(await featureBlockedMessage("payments_enabled")).toBeNull();
    expect(await featureBlockedMessage("wallets")).toBe(FEATURE_FLAGS.wallets.off);
  });

  it("falha fechada: erro do banco, resposta vazia ou flag ausente bloqueiam", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000" } });
    expect(await isFeatureEnabled("payments_enabled")).toBe(false);
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await isFeatureEnabled("payments_enabled")).toBe(false);
    rpc.mockResolvedValueOnce({ data: {}, error: null });
    expect(await isFeatureEnabled("creator_publishing")).toBe(false);
    rpc.mockRejectedValueOnce(new Error("rede"));
    expect(await isFeatureEnabled("wallets")).toBe(false);
  });

  it("só o valor booleano true conta como ligada", async () => {
    rpc.mockResolvedValue({ data: { payments_enabled: "true" }, error: null });
    expect(await isFeatureEnabled("payments_enabled")).toBe(false);
  });
});

describe("setFeatureFlagAction", () => {
  const form = (o: Record<string, string>) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(o)) fd.set(k, v);
    return fd;
  };

  it("exige MFA de quem gerencia configurações e chama a RPC auditada", async () => {
    rpc.mockResolvedValue({ error: null });
    const r = await setFeatureFlagAction(
      null,
      form({ key: "payments_enabled", enable: "false", reason: "incidente no provedor" }),
    );
    expect(requireStaffMfa).toHaveBeenCalledWith("settings.manage");
    expect(rpc).toHaveBeenCalledWith("set_feature_flag", {
      p_key: "payments_enabled",
      p_enabled: false,
      p_reason: "incidente no provedor",
    });
    expect(r.ok).toBe(true);
  });

  it("recusa flag desconhecida, motivo curto e valor inválido sem tocar no banco", async () => {
    for (const fields of [
      { key: "outra", enable: "true", reason: "motivo válido" },
      { key: "wallets", enable: "true", reason: "oi" },
      { key: "wallets", enable: "talvez", reason: "motivo válido" },
    ]) {
      expect((await setFeatureFlagAction(null, form(fields))).ok).toBe(false);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("traduz permissão negada do banco", async () => {
    rpc.mockResolvedValue({ error: { code: "42501" } });
    const r = await setFeatureFlagAction(
      null,
      form({ key: "wallets", enable: "true", reason: "motivo válido" }),
    );
    expect(r).toEqual({ ok: false, message: "Acesso negado." });
  });
});
