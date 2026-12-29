import { userForSofia } from "@/server/sofia/access";
import { listConversations, readCursor } from "@/server/sofia/history";

export async function GET(request: Request) {
  const access = await userForSofia();
  if (!access.user) return Response.json({ code: "forbidden" }, { status: access.status });
  let cursor;
  try {
    cursor = readCursor(request);
  } catch {
    return Response.json({ code: "invalid" }, { status: 400 });
  }
  try {
    return Response.json(await listConversations(cursor), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json({ code: "unavailable" }, { status: 503 });
  }
}
