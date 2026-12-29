"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { browserSupabase } from "@/lib/supabase-browser";
import { watchPage } from "@/lib/watch-page";
import { inboxVersion, SUPPORT_PAGE_SIZE } from "./constants";

import { inboxSchema, type InboxFilter } from "./inbox";

export function SupportRefresh({
  userId,
  version,
  filter,
}: {
  userId?: string;
  version: string;
  filter?: InboxFilter;
}) {
  const router = useRouter();
  useEffect(() => {
    let lastSync = Date.now();
    return watchPage({
      interval: 8000,
      refresh() {
        lastSync = Date.now();
        router.refresh();
      },
      async changed(signal) {
        // Revalida também permissões, perfis e horários relativos.
        if (Date.now() - lastSync >= 120000) return true;
        const db = browserSupabase();
        if (userId) {
          const { data, error } = await db
            .from("support_messages")
            .select("id")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(1)
            .abortSignal(signal);
          if (error) throw error;
          return (data[0]?.id ?? "") !== version;
        }
        const { data, error } = await db
          .rpc("admin_support_inbox", {
            p_filter: filter ?? "todas",
            p_page: 1,
            p_size: SUPPORT_PAGE_SIZE,
          })
          .abortSignal(signal);
        if (error) throw error;
        const inbox = inboxSchema.parse(data);
        return inboxVersion(inbox.items, inbox) !== version;
      },
    });
  }, [router, userId, version, filter]);
  return null;
}
