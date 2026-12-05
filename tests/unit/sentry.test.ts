import { beforeEach, describe, expect, it, vi } from "vitest";

const captureException = vi.fn();
const getClient = vi.fn();
vi.mock("@sentry/nextjs", () => ({ init: vi.fn(), captureException, getClient }));

const { scrubEvent, sendToSentry } = await import("@/server/sentry");
const { reportError } = await import("@/server/monitoring");

beforeEach(() => {
  captureException.mockReset();
  getClient.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("scrubEvent", () => {
  it("remove request, usuário e breadcrumbs e mascara mensagens", () => {
    const event = scrubEvent({
      type: undefined,
      message: "falha https://x.test/a?token=abc123abc123abc123abc123abc123",
      request: { url: "https://x.test", headers: { cookie: "sb=1" }, data: "cpf" },
      user: { id: "u1", ip_address: "1.1.1.1" },
      breadcrumbs: [{ message: "GET /?x=1" }],
      exception: {
        values: [
          {
            type: "Error",
            value: "Bearer abcdefghijklmnopqrstuvwxyz123456",
            stacktrace: { frames: [{ vars: { cpf: "123" } }] },
          },
        ],
      },
    });
    expect(event.request).toBeUndefined();
    expect(event.user).toBeUndefined();
    expect(event.breadcrumbs).toBeUndefined();
    expect(event.message).not.toContain("abc123");
    expect(event.exception?.values?.[0]?.value).toBe("Bearer [redacted]");
    expect(event.exception?.values?.[0]?.stacktrace?.frames?.[0]?.vars).toBeUndefined();
  });
});

describe("envio ao Sentry", () => {
  it("sem cliente iniciado (sem DSN) não envia nada", () => {
    getClient.mockReturnValue(undefined);
    sendToSentry("t", "Error", "m", {});
    expect(captureException).not.toHaveBeenCalled();
  });

  it("com cliente envia um erro novo e já mascarado, nunca o original", () => {
    getClient.mockReturnValue({});
    const original = new Error("falha bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw");
    reportError("cron.telegram.sweep", original, { eventType: "X" });
    expect(captureException).toHaveBeenCalledTimes(1);
    const [sent, hint] = captureException.mock.calls[0]!;
    expect(sent).not.toBe(original);
    expect((sent as Error).message).not.toContain("AAHdq");
    expect(hint).toMatchObject({ tags: { tag: "cron.telegram.sweep" } });
  });

  it("falha do Sentry nunca derruba quem reporta", () => {
    getClient.mockReturnValue({});
    captureException.mockImplementation(() => {
      throw new Error("sentry fora");
    });
    expect(() => reportError("x", new Error("y"))).not.toThrow();
  });
});
