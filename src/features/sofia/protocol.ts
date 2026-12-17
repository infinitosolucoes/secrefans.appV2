import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 2000;
export const SOFIA_MODELS = [
  ["openai/gpt-6-luna", "GPT-6 Luna"],
  ["openai/gpt-6.1-sol", "GPT-6.1 Sol"],
] as const;

export const chatInput = z.union([
  z
    .object({
      requestId: z.uuid(),
      conversationId: z.uuid().optional(),
      message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    })
    .strict(),
  z
    .object({
      requestId: z.uuid(),
      conversationId: z.uuid().optional(),
      retryOf: z.uuid(),
    })
    .strict(),
]);

export type MessageStatus = "pending" | "complete" | "blocked" | "cancelled" | "failed";
export type Conversation = { id: string; title: string; updated_at: string };
export type ChatMessage = {
  id: string;
  request_id: string;
  role: "user" | "assistant";
  content: string;
  status: MessageStatus;
};
export type Page<T> = { items: T[]; cursor: string | null };
export type ChatEvent =
  | { type: "start"; conversationId: string }
  | { type: "text"; delta: string }
  | { type: "end"; status: Exclude<MessageStatus, "pending"> };

export const chatErrors = {
  unavailable: "A Sofia está temporariamente indisponível. Tente novamente mais tarde.",
  limit: "Você atingiu o limite diário da Sofia. Você poderá voltar amanhã.",
  busy: "Aguarde a resposta em andamento antes de enviar outra mensagem.",
  conflict: "Esta tentativa não pode ser repetida. Atualize a conversa e continue.",
  missing: "Esta conversa não está mais disponível.",
  forbidden: "A Sofia está disponível para fãs e criadores com conta ativa.",
  invalid: "Confira a mensagem e tente novamente.",
  blocked:
    "A Sofia pode ajudar com dúvidas sobre o site, suporte e divulgação não explícita. Reformule o pedido sem incluir conteúdo íntimo ou dados pessoais.",
  failed: "A Sofia não conseguiu concluir a resposta. Tente novamente.",
  cancelled: "Resposta interrompida.",
};

export function chatError(code: string) {
  return Object.hasOwn(chatErrors, code)
    ? chatErrors[code as keyof typeof chatErrors]
    : chatErrors.unavailable;
}
