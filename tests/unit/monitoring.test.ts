import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redact, reportError } from "@/server/monitoring";

describe("redact", () => {
  it("mascara token do Telegram, Bearer, chave longa e query string", () => {
    const out = redact(
      "falha https://api.telegram.org/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/send?chat=1 " +
        "Authorization: Bearer abc.def " +
        "key $aact_YTU5YTE0M2M2N2I4MTliNzk0YTI5N2U5MzdjNWZmNDQ6OjAwMDAwMDAwMDAwMDAwNDQ3NTM6OiRhYWNoXzdi",
    );
    expect(out).not.toMatch(/AAHdq|123456789|abc\.def|aact_|chat=1/);
    expect(out).toContain("[redacted]");
  });

  it("limita o tamanho", () => {
    expect(redact("x ".repeat(500)).length).toBeLessThanOrEqual(200);
  });
});

describe("reportError", () => {
  const spy = vi.spyOn(console, "error");
  beforeEach(() => spy.mockImplementation(() => {}));
  afterEach(() => spy.mockReset());

  it("escreve uma linha JSON com tag, nome, código e contexto, sem stack", () => {
    const err = Object.assign(new Error("boom"), { code: "P0002" });
    reportError("webhook.asaas.apply", err, { eventType: "PAYMENT_RECEIVED" });
    const line = JSON.parse(spy.mock.calls[0]![0] as string);
    expect(line).toEqual({
      level: "error",
      tag: "webhook.asaas.apply",
      name: "Error",
      code: "P0002",
      message: "boom",
      eventType: "PAYMENT_RECEIVED",
    });
  });

  it("aceita valores que não são Error e nunca lança", () => {
    expect(() => reportError("x", "texto")).not.toThrow();
    expect(() => reportError("x", null)).not.toThrow();
    spy.mockImplementation(() => {
      throw new Error("console quebrado");
    });
    expect(() => reportError("x", new Error("y"))).not.toThrow();
  });
});
