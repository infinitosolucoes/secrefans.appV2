"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffMfa, requireUser } from "@/server/auth/session";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import { publicationSupportReply } from "@/server/sofia/publication-help";
import { reportError } from "@/server/monitoring";
import { createServiceSupabase, createServerSupabase } from "@/server/auth/supabase";
import { SUPPORT_INBOX_PATH, SUPPORT_PATH } from "./constants";

interface MessageResult {
  error?: string;
  nextId?: string;
}

const messageSchema = z.object({
  requestId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

export async function sendSupportMessageAction(
  recipient: string | null,
  previous: MessageResult | null,
  formData: FormData,
): Promise<MessageResult> {
  if (recipient !== null) {
    await requireStaffMfa("support.manage");
    if (!z.string().uuid().safeParse(recipient).success) {
      return { error: "Conversa inválida.", nextId: previous?.nextId };
    }
  } else {
    await requireUser(SUPPORT_PATH);
  }

  const failure = (error: string) => ({ error, nextId: previous?.nextId });
  const parsed = messageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return failure("Escreva uma mensagem de até 2.000 caracteres.");

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("send_support_message", {
    p_id: parsed.data.requestId,
    p_body: parsed.data.body,
    p_user_id: recipient ?? undefined,
  });
  if (error?.code === "42501") return failure("A conversa está indisponível para esta conta.");
  if (error?.code === "P0002") return failure("Conversa não encontrada.");
  if (error?.code === "23505") {
    return failure(
      "Este formulário já enviou uma mensagem. Recarregue a página para escrever outra.",
    );
  }
  if (error) return failure("Não foi possível confirmar o envio. Tente com a mesma mensagem.");

  // The user's ticket is already saved. On any failure it stays in the team's queue.
  if (recipient === null && !formData.has("humanOnly")) {
    const answer = publicationSupportReply(parsed.data.body, PAID_FEATURES_ENABLED);
    if (answer) {
      try {
        const result = await createServiceSupabase().rpc("sofia_support_reply", {
          p_message: parsed.data.requestId,
          p_answer: answer,
        });
        if (result.error) throw result.error;
      } catch {
        reportError("sofia.support", new Error("Automatic reply unavailable"));
      }
    }
  }
  revalidatePath(recipient === null ? SUPPORT_PATH : SUPPORT_INBOX_PATH);
  return { nextId: randomUUID() };
}
