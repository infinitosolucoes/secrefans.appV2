"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { browserSupabase } from "@/lib/supabase-browser";

/** A entrega independe da aba ativa. Recupera também o que chegou sem conexão. */
export function RealtimeRefresher({ userId, inChat }: { userId: string; inChat: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const db = browserSupabase();
    let disposed = false;
    let running = false;
    let again = false;
    let retry: ReturnType<typeof setTimeout>;
    let refresh: ReturnType<typeof setTimeout> | undefined;
    function scheduleRefresh() {
      if (disposed || refresh) return;
      refresh = setTimeout(() => {
        refresh = undefined;
        router.refresh();
      }, 180);
    }
    async function deliver() {
      if (disposed) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      clearTimeout(retry);
      try {
        do {
          again = false;
          const { data, error } = await db
            .from("messages")
            .select("id")
            .neq("sender_id", userId)
            .eq("pending_unread", true)
            .is("delivered_at", null)
            .is("deleted_at", null)
            .limit(100);
          if (error) throw error;
          if (disposed || !data.length) continue;
          const result = await db.rpc("mark_messages_delivered", { p_ids: data.map((m) => m.id) });
          if (result.error) throw result.error;
          again ||= data.length === 100;
        } while (!disposed && again);
      } catch {
        if (!disposed) retry = setTimeout(deliver, 15000);
      } finally {
        running = false;
      }
    }
    function sync() {
      void deliver();
      if (inChat) scheduleRefresh();
    }
    const channel = db
      .channel(`receipts-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (event) => {
        if (event.eventType === "INSERT" && event.new.sender_id !== userId) void deliver();
        if (inChat) scheduleRefresh();
      })
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "conversations" },
        scheduleRefresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") sync();
      });
    void deliver();
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    return () => {
      disposed = true;
      clearTimeout(refresh);
      clearTimeout(retry);
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
      void db.removeChannel(channel);
    };
  }, [userId, inChat, router]);
  return null;
}

/** Somente IDs recebidos e renderizados nesta conversa podem ser lidos. */
export function ReadReceipts({
  conversationId,
  pendingIds,
}: {
  conversationId: string;
  pendingIds: string[];
}) {
  const router = useRouter();
  const batch = pendingIds.join(",");
  useEffect(() => {
    if (!batch) return;
    let stopped = false;
    let busy = false;
    let retry: ReturnType<typeof setTimeout>;
    async function read() {
      if (busy || stopped || document.visibilityState !== "visible" || !document.hasFocus()) return;
      busy = true;
      clearTimeout(retry);
      const { error } = await browserSupabase().rpc("mark_messages_read", {
        p_conversation_id: conversationId,
        p_ids: batch.split(","),
      });
      if (stopped) return;
      if (error) {
        busy = false;
        retry = setTimeout(read, 15000);
      } else {
        router.refresh();
      }
    }
    document.addEventListener("visibilitychange", read);
    window.addEventListener("focus", read);
    window.addEventListener("online", read);
    void read();
    return () => {
      stopped = true;
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", read);
      window.removeEventListener("focus", read);
      window.removeEventListener("online", read);
    };
  }, [conversationId, batch, router]);
  return null;
}
