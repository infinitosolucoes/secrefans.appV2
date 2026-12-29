import { describe, expect, it } from "vitest";
import { blockBoundary, gatewayMessages } from "@/server/sofia/content";
import { chatInput } from "@/features/sofia/protocol";
import type { ModelMessage } from "ai";

const requestId = "10000000-0000-4000-a000-000000000001";

describe("Sofia chat", () => {
  it("validates ownership-independent request parameters and excludes client-supplied identity", () => {
    expect(chatInput.parse({ requestId, message: "  oi  " })).toEqual({ requestId, message: "oi" });
    expect(chatInput.safeParse({ requestId, message: "oi", creatorId: requestId }).success).toBe(
      false,
    );
    expect(chatInput.safeParse({ requestId, message: "a".repeat(2001) }).success).toBe(false);
    expect(chatInput.safeParse({ requestId, retryOf: requestId, message: "oi" }).success).toBe(
      false,
    );
  });

  it("bounds the supplied history and keeps the latest creator message", () => {
    const history: Extract<ModelMessage, { role: "user" }>[] = Array.from(
      { length: 16 },
      (_, index) => ({
        role: "user",
        content: `Message ${index}`,
      }),
    );
    const messages = gatewayMessages(history, [
      { title: "Guia", content: "Cadastro gratuito", source_path: "/como-comecar" },
    ]);
    expect(messages).toHaveLength(12);
    expect(messages[0]?.content).toContain("/como-comecar");
    expect(messages[0]?.content).toContain("Message 4");
    expect(messages.at(-1)?.content).toBe("Message 15");
    expect(
      gatewayMessages(
        history.map((item) => ({ ...item, content: "a".repeat(2000) })),
        [],
      )
        .map((item) => item.content)
        .join("").length,
    ).toBeLessThan(8100);
  });

  it("waits for paragraph boundaries and bounds blocks with no paragraph", () => {
    expect(blockBoundary("Resposta incompleta")).toBe(0);
    expect(blockBoundary("Pronto.\n\nSegunda parte")).toBe(9);
    expect(blockBoundary("a".repeat(810))).toBe(800);
  });
});
