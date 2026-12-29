import { z } from "zod";
import { createServiceSupabase } from "@/server/auth/supabase";
import { userForSofia, sameOrigin } from "@/server/sofia/access";
import { conversationHistory, readCursor } from "@/server/sofia/history";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteParams) {
  const access = await userForSofia();
  if (!access.user) return Response.json({ code: "forbidden" }, { status: access.status });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ code: "missing" }, { status: 404 });
  let cursor;
  try {
    cursor = readCursor(request);
  } catch {
    return Response.json({ code: "invalid" }, { status: 400 });
  }
  try {
    const data = await conversationHistory(id, cursor);
    return data
      ? Response.json(data, { headers: { "Cache-Control": "private, no-store" } })
      : Response.json({ code: "missing" }, { status: 404 });
  } catch {
    return Response.json({ code: "unavailable" }, { status: 503 });
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  if (!sameOrigin(request)) return Response.json({ code: "forbidden" }, { status: 403 });
  const access = await userForSofia();
  if (!access.user) return Response.json({ code: "forbidden" }, { status: access.status });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ code: "missing" }, { status: 404 });
  const { data, error } = await createServiceSupabase().rpc("sofia_delete", {
    p_creator: access.user.id,
    p_conversation: id,
  });
  if (error) return Response.json({ code: "unavailable" }, { status: 503 });
  if (data === "deleted") return new Response(null, { status: 204 });
  return Response.json(
    { code: data },
    { status: data === "busy" ? 409 : data === "forbidden" ? 403 : 404 },
  );
}
