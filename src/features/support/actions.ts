"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffMfa, requireUser } from "@/server/auth/session";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import { supportTopics } from "@/server/sofia/support-topics";
import { answerSupport } from "@/server/sofia/support";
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
  const { requestId, body } = parsed.data;
  const selected =
    recipient === null && !formData.has("humanOnly")
      ? supportTopics(body, PAID_FEATURES_ENABLED)
      : [];
  const automatic = selected.length > 0;
  const { data, error } =
    recipient === null
      ? await supabase.rpc("route_support_question", {
          p_id: requestId,
          p_body: body,
          p_automatic: automatic,
          p_human_only: formData.has("humanOnly"),
        })
      : await supabase.rpc("send_support_message", {
          p_id: requestId,
          p_body: body,
          p_user_id: recipient,
        });
  if (error?.code === "42501") return failure("A conversa está indisponível para esta conta.");
  if (error?.code === "P0002") return failure("Conversa não encontrada.");
  if (error?.code === "23505") {
    return failure(
      "Este formulário já enviou uma mensagem. Recarregue a página para escrever outra.",
    );
  }
  if (error) return failure("Não foi possível confirmar o envio. Tente com a mesma mensagem.");

  // A mensagem permanece na fila até que uma resposta validada seja gravada.
  if (automatic && data === true && !(await answerSupport(requestId, selected))) {
    // The ticket remains pending even if marking its history fails.
    try {
      const { error: markError } = await createServiceSupabase()
        .from("support_messages")
        .update({ support_route: "unresolved" })
        .eq("id", requestId)
        .eq("from_staff", false)
        .is("support_route", null);
      if (markError) throw markError;
    } catch {
      reportError("sofia.handoff", new Error("Failed to mark support handoff"));
    }
  }
  revalidatePath(SUPPORT_INBOX_PATH);
  revalidatePath(SUPPORT_PATH);
  return { nextId: randomUUID() };
}
