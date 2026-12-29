export type ReceiptStatus = "Enviada" | "Entregue" | "Lida";

export function receiptStatus(
  message:
    | {
        sender_id: string;
        deleted_at: string | null;
        delivered_at: string | null;
        read_at: string | null;
      }
    | undefined,
  userId: string,
): ReceiptStatus | null {
  if (!message || message.sender_id !== userId || message.deleted_at) return null;
  return message.read_at ? "Lida" : message.delivered_at ? "Entregue" : "Enviada";
}
