import "server-only";
import { z } from "zod";
import { createServerSupabase } from "@/server/auth/supabase";
import type { ChatMessage, Conversation, Page } from "@/features/sofia/protocol";

const pageSize = 30;
const cursorSchema = z.object({ at: z.iso.datetime({ offset: true }), id: z.uuid() });
const messageSchema = z.object({
  id: z.string(),
  request_id: z.string(),
  created_at: z.string(),
  content: z.string(),
  role: z.enum(["user", "assistant"]),
  status: z.enum(["pending", "complete", "blocked", "cancelled", "failed"]),
});

export function readCursor(request: Request) {
  const raw = new URL(request.url).searchParams.get("cursor");
  if (raw === null) return undefined;
  if (raw.length > 200 || !/^[a-zA-Z0-9_-]+$/.test(raw)) throw new Error("invalid cursor");
  return cursorSchema.parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
}

function page<T extends { id: string }>(rows: T[], timestamp: (row: T) => string): Page<T> {
  const items = rows.slice(0, pageSize);
  const last = items.at(-1);
  return {
    items,
    cursor:
      rows.length > pageSize && last
        ? Buffer.from(JSON.stringify({ at: timestamp(last), id: last.id })).toString("base64url")
        : null,
  };
}

export async function listConversations(
  cursor: ReturnType<typeof readCursor>,
): Promise<Page<Conversation>> {
  const db = await createServerSupabase();
  let query = db
    .from("sofia_conversations")
    .select("id,title,updated_at")
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);
  if (cursor)
    query = query.or(
      `updated_at.lt.${cursor.at},and(updated_at.eq.${cursor.at},id.lt.${cursor.id})`,
    );
  const { data, error } = await query;
  if (error) throw error;
  return page(data, (row) => row.updated_at);
}

export async function conversationHistory(id: string, cursor: ReturnType<typeof readCursor>) {
  const db = await createServerSupabase();
  const { data: conversation, error: conversationError } = await db
    .from("sofia_conversations")
    .select("id,title,updated_at")
    .eq("id", id)
    .maybeSingle();
  if (conversationError) throw conversationError;
  if (!conversation) return null;

  let query = db
    .from("sofia_messages")
    .select("id,role,content,status,request_id,created_at")
    .eq("conversation_id", id)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);
  if (cursor)
    query = query.or(
      `created_at.lt.${cursor.at},and(created_at.eq.${cursor.at},id.lt.${cursor.id})`,
    );
  const { data, error } = await query;
  if (error) throw error;
  const messages: Page<ChatMessage> = page(
    z.array(messageSchema).parse(data),
    (row) => row.created_at,
  );
  return { conversation, ...messages, items: messages.items.reverse() };
}
