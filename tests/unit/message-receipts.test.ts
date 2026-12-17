import { describe, expect, it } from "vitest";
import { receiptStatus } from "../../src/features/messages/receipts";

describe("tiques do chat", () => {
  const sent = { sender_id: "fan", deleted_at: null, delivered_at: null, read_at: null };
  const delivered = { ...sent, delivered_at: "2026-12-16T10:00:00Z" };
  const read = { ...delivered, read_at: "2026-12-16T10:01:00Z" };

  it("usa a confirmação persistida mais avançada", () => {
    expect(receiptStatus(sent, "fan")).toBe("Enviada");
    expect(receiptStatus(delivered, "fan")).toBe("Entregue");
    expect(receiptStatus(read, "fan")).toBe("Lida");
  });

  it("omite tiques em mensagens recebidas, apagadas ou ausentes", () => {
    expect(receiptStatus(read, "creator")).toBeNull();
    expect(receiptStatus({ ...read, deleted_at: read.read_at }, "fan")).toBeNull();
    expect(receiptStatus(undefined, "fan")).toBeNull();
  });
});
