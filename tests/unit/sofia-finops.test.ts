import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TurnUsage } from "@/server/sofia/gateway";
import { ratesFor, policySchema } from "@/server/sofia/finops";
import { destinyModel } from "@/server/sofia/destiny";
import { savePolicy } from "@/features/sofia/finops-actions";
const mocks = vi.hoisted(() => ({ staff: vi.fn(), insert: vi.fn(), read: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/auth/session", () => ({ requireStaffMfa: mocks.staff }));
vi.mock("@/server/auth/supabase", () => ({
  createServiceSupabase: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ abortSignal: () => ({ maybeSingle: mocks.read }) }) }),
      insert: mocks.insert,
    }),
  }),
}));
const id = "gemini-3-flash";
const policy = { model: "auto", priceModel: id, input: 1, output: 2, target: 20 };
function form() {
  const f = new FormData();
  for (const [key, value] of Object.entries({ ...policy, revision: "", reason: "Teste de modelo" }))
    f.set(key, String(value));
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("DESTINY_AI_API_KEY", "test");
  vi.stubEnv("DESTINY_AI_MODEL", "");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ data: [{ id }] })),
  );
  mocks.staff.mockResolvedValue({ id: "admin", roles: ["super_admin"] });
  mocks.read.mockResolvedValue({ data: null, error: null });
  mocks.insert.mockReturnValue({
    select: () => ({ maybeSingle: async () => ({ data: { key: "ok" }, error: null }) }),
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("FinOps da Sofia", () => {
  it("soma custos da geração e da moderação por milhão", () => {
    const usage = new TurnUsage();
    usage.setDestinyRate(id, ratesFor(policy, id));
    for (let i = 0; i < 3; i++)
      usage.add(id, { inputTokens: 1000, outputTokens: 500 } as Parameters<TurnUsage["add"]>[1]);
    expect(usage.snapshot()).toEqual({
      p_input_tokens: 3000,
      p_output_tokens: 1500,
      p_cost: 0.006,
    });
  });
  it("não transfere tarifas quando o modelo automático muda", () => {
    expect(ratesFor(policy, "gemini-4-flash")).toBeUndefined();
    expect(ratesFor({ ...policy, input: 0, output: 0 }, id)).toEqual([0, 0]);
  });
  it("rejeita preços incompletos, negativos e metas não positivas", () => {
    for (const fields of [{ input: null }, { output: -1 }, { target: 0 }])
      expect(policySchema.safeParse({ ...policy, ...fields }).success).toBe(false);
  });
  it("usa a escolha do painel e respeita a prioridade do ambiente", async () => {
    const signal = new AbortController().signal;
    expect(await destinyModel(signal, id)).toBe(id);
    vi.stubEnv("DESTINY_AI_MODEL", "gemini-2.5-flash");
    expect(await destinyModel(signal, id)).toBe("gemini-2.5-flash");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("exige permissão, MFA e super_admin antes de consultar o provedor", async () => {
    mocks.staff.mockResolvedValue({ roles: ["staff"] });
    expect(await savePolicy("", form())).toMatch(/restrito/);
    expect(mocks.staff).toHaveBeenCalledWith("settings.manage");
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("recusa modelo fora do catálogo e revisão antiga", async () => {
    const f = form();
    f.set("model", "gemini-8-flash");
    expect(await savePolicy("", f)).toMatch(/indisponível/);
    f.set("revision", "antiga");
    expect(await savePolicy("", f)).toMatch(/mudou/);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("salva tarifas decimais com autor e motivo sem gravar a chave", async () => {
    const f = form();
    f.set("input", "0,25");
    expect(await savePolicy("", f)).toMatch(/salva/);
    const row = mocks.insert.mock.calls[0]![0];
    expect(row.value.policy).toEqual({ ...policy, input: 0.25 });
    expect(row.value.history[0]).toMatchObject({ actor: "admin", reason: "Teste de modelo" });
    expect(Object.keys(row.value)).toEqual(["policy", "history"]);
  });
});
