"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { browserSupabase } from "@/lib/supabase-browser";

const TypingContext = createContext<ReadonlySet<string>>(new Set());
const PAUSE_MS = 3000;
const REFRESH_MS = 1500;

/** O rascunho nunca sai do campo. Agrupa as teclas e mantém os sinais em ordem. */
export function useTypingSignal(conversationId?: string) {
  const notify = useRef<(typing: boolean) => void>(() => {});
  useEffect(() => {
    if (!conversationId) return;
    const db = browserSupabase();
    let active = false;
    let last = 0;
    let timer: ReturnType<typeof setTimeout>;
    let queued: boolean | undefined;
    let sending = false;
    async function publish(typing: boolean) {
      queued = typing;
      if (sending) return;
      sending = true;
      try {
        while (queued !== undefined) {
          const next = queued;
          queued = undefined;
          await db
            .rpc("signal_chat_typing", {
              p_conversation_id: conversationId!,
              p_typing: next,
            })
            .abortSignal(AbortSignal.timeout(3000));
        }
      } finally {
        sending = false;
      }
    }
    function stop() {
      clearTimeout(timer);
      if (!active) return;
      active = false;
      void publish(false);
    }
    notify.current = (typing) => {
      if (!typing || document.hidden || !navigator.onLine) return stop();
      const now = Date.now();
      if (!active || now - last >= REFRESH_MS) {
        active = true;
        last = now;
        void publish(true);
      }
      clearTimeout(timer);
      timer = setTimeout(stop, PAUSE_MS);
    };
    window.addEventListener("blur", stop);
    window.addEventListener("offline", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      stop();
      notify.current = () => {};
      window.removeEventListener("blur", stop);
      window.removeEventListener("offline", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [conversationId]);
  return (typing: boolean) => notify.current(typing);
}

export function TypingProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [typing, setTyping] = useState<Set<string>>(new Set());
  useEffect(() => {
    const db = browserSupabase();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    let disposed = false;
    function remove(id: string) {
      clearTimeout(timers.get(id));
      if (timers.delete(id)) setTyping(new Set(timers.keys()));
    }
    function clear() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      if (!disposed) setTyping(new Set());
    }
    let channel: ReturnType<typeof db.channel> | undefined;
    async function subscribe() {
      // A sessão dos cookies precisa estar disponível antes de entrar no canal privado.
      await db.realtime.setAuth();
      if (disposed) return;
      channel = db
        .channel("chat-typing:" + userId, { config: { private: true } })
        .on("broadcast", { event: "typing" }, ({ payload }) => {
          const id = payload?.conversationId;
          if (disposed || typeof id !== "string") return;
          if (payload.typing !== true) return remove(id);
          const previous = timers.get(id);
          clearTimeout(previous);
          // Também expira se a conexão cair antes do sinal de parada.
          timers.set(
            id,
            setTimeout(() => remove(id), PAUSE_MS + REFRESH_MS),
          );
          if (!previous) setTyping(new Set(timers.keys()));
        })
        .subscribe((status) => {
          if (status !== "SUBSCRIBED") clear();
        });
    }
    void subscribe().catch(clear);
    window.addEventListener("offline", clear);
    return () => {
      disposed = true;
      clear();
      window.removeEventListener("offline", clear);
      if (channel) void db.removeChannel(channel);
    };
  }, [userId]);
  return <TypingContext.Provider value={typing}>{children}</TypingContext.Provider>;
}

export function TypingIndicator({
  conversationId,
  children,
}: {
  conversationId: string;
  children: ReactNode;
}) {
  const typing = useContext(TypingContext);
  if (!typing.has(conversationId)) return children;
  return (
    <span role="status" className="font-semibold text-green-400 claro:text-green-700">
      Digitando<span className="motion-safe:animate-pulse">...</span>
    </span>
  );
}
