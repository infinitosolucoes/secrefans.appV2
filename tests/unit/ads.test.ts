import { describe, it, expect } from "vitest";
import {
  destination,
  validCnpj,
  summary,
  eligible,
  end,
  type Campaign,
  type Metric,
} from "@/features/ads/model";
import { signUpSchema, handleSchema } from "@/features/identity/schemas";
describe("SecretFans Ads", () => {
  it("valida empresa e rotas reservadas", () => {
    expect(signUpSchema.shape.intent.parse("business")).toBe("business");
    for (const s of ["empresa", "lojas", "anuncie", "ofertas"])
      expect(handleSchema.safeParse(s).success).toBe(false);
    expect(validCnpj("11222333000181")).toBe(true);
    expect(validCnpj("11222333000189")).toBe(false);
    expect(validCnpj("00000000000000")).toBe(false);
  });
  it("aceita apenas destinos públicos HTTPS sem credenciais", () => {
    expect(destination("https://loja.example/produto")).toBe("https://loja.example/produto");
    for (const url of [
      "javascript:alert(1)",
      "https://a@loja.example",
      "http://loja.example",
      "https://localhost",
      "https://127.0.0.1",
      "//evil.example",
    ])
      expect(destination(url)).toBe("");
  });
  it("obedece contexto e relógio de São Paulo", () => {
    const c = {
      status: "approved",
      region: "SP",
      device: "mobile",
      context: "Lingerie",
      starts: "2026-12-31",
      days: 1,
      weekdays: [4],
      hour_from: 20,
      hour_to: 23,
    } as Campaign;
    const now = new Date("2027-01-01T00:00Z");
    expect(eligible(c, "SP", "Lingerie", "mobile", now)).toBe(true);
    expect(eligible(c, "", "Lingerie", "mobile", now)).toBe(false);
    expect(eligible(c, "SP", "Lingerie", "desktop", now)).toBe(false);
    expect(eligible(c, "SP", "Lingerie", "mobile", new Date("2027-01-01T02:00Z"))).toBe(false);
    expect(eligible({ ...c, status: "paused" }, "SP", "Lingerie", "mobile", now)).toBe(false);
    expect(end(c.starts, 1)).toBe("2027-01-01");
  });
  it("distingue alcance, impressões, contatos e cópias", () => {
    const m = summary(
      ["view", "view", "whatsapp", "copy"].map((kind) => ({ kind, visitor: "a" })) as Metric[],
      200,
    );
    expect(m.Alcance).toBe(1);
    expect(m.CTR).toBe("50.00%");
    expect(m["Cupons copiados"]).toBe(1);
    expect(summary([], 0).CPC).toBe("—");
  });
});
