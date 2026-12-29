"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaffMfa } from "@/server/auth/session";
import { createServerSupabase } from "@/server/auth/supabase";
import { platformMediaSchema } from "./platform-post-media";

const announcementFields = z.object({
  requestId: z.string().uuid(),
  title: z.string().trim().min(1).max(140),
  reason: z.string().trim().min(5).max(300),
  confirm: z.literal("on"),
});

const announcementSchema = announcementFields.extend({
  audience: z.enum(["creators", "users", "all"]),
  body: z.string().trim().min(1).max(280),
});

const platformPostSchema = announcementFields.extend({
  body: z.string().trim().max(2000),
});

export interface AnnouncementResult {
  ok: boolean;
  message: string;
  nextRequestId?: string;
}

export async function sendAnnouncementAction(
  previous: AnnouncementResult | null,
  formData: FormData,
): Promise<AnnouncementResult> {
  await requireStaffMfa("announcements.send");
  const failure = (message: string): AnnouncementResult => ({
    ok: false,
    message,
    nextRequestId: previous?.nextRequestId,
  });
  const parsed = announcementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return failure("Confira o público, os campos e a confirmação de envio.");
  }

  const { requestId, audience, title, body, reason } = parsed.data;
  const supabase = await createServerSupabase();
  const { data: count, error } = await supabase.rpc("send_admin_announcement", {
    p_request_id: requestId,
    p_audience: audience,
    p_title: title,
    p_body: body,
    p_reason: reason,
  });

  if (error) {
    if (error.code === "42501") return failure("Acesso negado.");
    if (error.code === "23505") {
      return failure(
        "Este formulário já concluiu um envio. Confira a auditoria e recarregue a página para criar outro comunicado.",
      );
    }
    return failure("Não foi possível confirmar o envio. Tente novamente com os mesmos dados.");
  }
  if (!count) return failure("Nenhuma conta ativa no público selecionado.");

  return {
    ok: true,
    message:
      count === 1
        ? "Comunicado enviado para 1 conta."
        : `Comunicado enviado para ${count.toLocaleString("pt-BR")} contas.`,
    nextRequestId: randomUUID(),
  };
}

export async function publishPlatformPostAction(
  previous: AnnouncementResult | null,
  formData: FormData,
  media: unknown,
): Promise<AnnouncementResult> {
  await requireStaffMfa("announcements.send");
  const failure = (message: string): AnnouncementResult => ({
    ok: false,
    message,
    nextRequestId: previous?.nextRequestId,
  });
  const parsed = platformPostSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return failure("Confira os campos e a confirmação de publicação.");
  const attachments = platformMediaSchema.safeParse(media);
  if (!attachments.success) return failure("Confira os arquivos selecionados.");

  const { requestId, title, body, reason } = parsed.data;
  if (!body && attachments.data.length === 0) {
    return failure("Escreva uma mensagem ou adicione uma foto ou vídeo.");
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("publish_platform_feed_post", {
    p_id: requestId,
    p_title: title,
    p_body: body,
    p_reason: reason,
    ...(attachments.data.length ? { p_media: attachments.data } : {}),
  });
  if (error?.code === "42501") return failure("Acesso negado.");
  if (error?.code === "22023") return failure("Confira os campos e os arquivos selecionados.");
  if (error?.code === "23505") {
    return failure(
      "Este formulário já publicou no feed. Recarregue a página para publicar novamente.",
    );
  }
  if (error) return failure("Não foi possível confirmar a publicação. Tente com os mesmos dados.");

  revalidatePath("/inicio");
  return { ok: true, message: "Publicado no feed de todos.", nextRequestId: randomUUID() };
}
