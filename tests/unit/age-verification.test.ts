import { describe, expect, it } from "vitest";
import { safeAgeReturn } from "@/features/age-gate/constants";
import { classifyYotiResult } from "@/server/age-verification/yoti";

const id = "10000000-0000-4000-8000-000000000001";
const approved = {
  id,
  type: "OVER",
  status: "COMPLETE",
  method: "DOC_SCAN",
  result: true,
  age: 18,
};

describe("resultado da verificação de maioridade", () => {
  it("aceita a verificação documental positiva da sessão esperada", () => {
    expect(classifyYotiResult(approved, id)).toBe("verified");
  });
  it.each([
    { status: "FAIL" },
    { status: "CANCELLED" },
    { status: "UNKNOWN" },
    { type: "AGE" },
    { method: "AGE_ESTIMATION" },
    { result: false },
    { result: "true" },
    { age: 16 },
    { id: "10000000-0000-4000-8000-000000000002" },
  ])("rejeita um resultado inadequado: %o", (override) => {
    expect(classifyYotiResult({ ...approved, ...override }, id)).toBe("rejected");
  });
  it.each(["PENDING", "PROCESSING", "IN_PROGRESS"])("aguarda o status %s", (status) => {
    expect(classifyYotiResult({ id, type: "OVER", status }, id)).toBe("pending");
  });
});

describe("destino após verificação", () => {
  it("preserva o cadastro de criador", () => {
    expect(safeAgeReturn("/criar-conta?perfil=criador")).toBe("/criar-conta?perfil=criador");
  });
  it.each(["https://example.com", "//example.com", "/\\example.com", "/aviso-18/retorno"])(
    "recusa o destino %s",
    (path) => expect(safeAgeReturn(path)).toBe("/inicio"),
  );
});
