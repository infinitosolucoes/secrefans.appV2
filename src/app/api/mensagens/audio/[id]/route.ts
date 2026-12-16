import { after } from "next/server";
import { UUID_RE } from "@/features/content/constants";
import { MAX_VOICE_BYTES, validVoice, VOICE_BUCKET, voicePath } from "@/features/messages/voice";
import { getSessionUser } from "@/server/auth/session";
import { createServerSupabase, createServiceSupabase } from "@/server/auth/supabase";
import { dispatchPendingEmails } from "@/server/email";
import { checkUserRateLimit } from "@/server/security/rateLimit";

type Context = { params: Promise<{ id: string }> };

async function participant() {
  const user = await getSessionUser();
  return user?.status === "active" && (!user.hasMfaFactor || user.aal === "aal2") ? user : null;
}

export async function GET(_: Request, { params }: Context) {
  const { id } = await params;
  if (!UUID_RE.test(id) || !(await participant())) return new Response(null, { status: 404 });
  // A consulta com a sessão do leitor aplica a RLS antes da assinatura.
  const db = await createServerSupabase();
  const { data } = await db
    .from("messages")
    .select("sender_id,conversation_id")
    .eq("id", id)
    .is("deleted_at", null)
    .not("voice_seconds", "is", null)
    .maybeSingle();
  if (!data) return new Response(null, { status: 404 });
  const { data: signed } = await createServiceSupabase()
    .storage.from(VOICE_BUCKET)
    .createSignedUrl(voicePath(data.sender_id, data.conversation_id, id), 600);
  if (!signed) return new Response(null, { status: 404 });
  return new Response(null, {
    status: 307,
    headers: {
      Location: signed.signedUrl,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const conversation = new URL(request.url).searchParams.get("conversation");
  if (
    !conversation ||
    !UUID_RE.test(conversation) ||
    !UUID_RE.test(id) ||
    request.headers.get("content-type") !== "audio/wav" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return new Response(null, { status: 400 });
  const me = await participant();
  if (!me) return new Response(null, { status: 401 });
  if (await checkUserRateLimit("message", me.id)) return new Response(null, { status: 429 });
  if (Number(request.headers.get("content-length")) > MAX_VOICE_BYTES)
    return new Response(null, { status: 413 });
  const db = await createServerSupabase();
  const { data: conv } = await db
    .from("conversations")
    .select("id")
    .eq("id", conversation)
    .maybeSingle();
  if (!conv) return new Response(null, { status: 403 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!validVoice(bytes)) return new Response(null, { status: 422 });
  const bucket = createServiceSupabase().storage.from(VOICE_BUCKET);
  const path = voicePath(me.id, conversation, id);
  const { error: upload } = await bucket.upload(path, bytes, {
    contentType: "audio/wav",
    upsert: false,
  });
  if (upload) {
    // Uma repetição após perda da resposta não deve publicar outro áudio.
    const { data } = await db
      .from("messages")
      .select("id")
      .eq("id", id)
      .eq("sender_id", me.id)
      .eq("conversation_id", conversation)
      .not("voice_seconds", "is", null)
      .maybeSingle();
    return new Response(null, { status: data ? 204 : 503 });
  }
  const { error } = await db.rpc("send_voice_message", {
    p_conversation_id: conversation,
    p_message_id: id,
  });
  if (error) {
    if (error.code) await bucket.remove([path]);
    return new Response(null, { status: error.code === "42501" ? 403 : 503 });
  }
  after(() => dispatchPendingEmails().catch(() => undefined));
  return new Response(null, { status: 204 });
}
