import { expect, it, vi } from "vitest";
import { userForSofia } from "@/server/sofia/access";

const session = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth/session", () => ({ getSessionUser: session }));
vi.mock("@/server/auth/supabase", () => ({ createServiceSupabase: vi.fn() }));

const fan = { id: "fan", roles: ["fan"], status: "active", hasMfaFactor: false, aal: "aal1" };

it.each([["fan"], ["creator"]])("permite a conta ativa de %s", async (role) => {
  const user = { ...fan, roles: [role] };
  session.mockResolvedValueOnce(user);
  expect(await userForSofia()).toEqual({ user });
});

it("exige sessão, papel permitido, conta ativa e segundo fator quando habilitado", async () => {
  session.mockResolvedValueOnce(null);
  expect(await userForSofia()).toEqual({ status: 401 });
  for (const change of [{ roles: [] }, { status: "suspended" }, { hasMfaFactor: true }]) {
    session.mockResolvedValueOnce({ ...fan, ...change });
    expect(await userForSofia()).toEqual({ status: 403 });
  }
  session.mockResolvedValueOnce({ ...fan, hasMfaFactor: true, aal: "aal2" });
  expect(await userForSofia()).toHaveProperty("user.id", fan.id);
});
