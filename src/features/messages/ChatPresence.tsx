"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { browserSupabase } from "@/lib/supabase-browser";
import { cn } from "@/lib/cn";

type Presence = {
  online: Set<string>;
  visible: boolean | null;
  saving: boolean;
  error: boolean;
  toggle: () => void;
};

const PresenceContext = createContext<Presence | null>(null);

export function ChatPresence({
  contacts,
  children,
}: {
  contacts?: string[];
  children: React.ReactNode;
}) {
  const ids = [...new Set(contacts)].join(",");
  const [online, setOnline] = useState(new Set<string>());
  const [visible, setVisible] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef({ version: 0 });
  const changing = useRef(false);

  const sync = useCallback(
    async (preference?: boolean) => {
      if (changing.current) return;
      if (preference === undefined && (document.hidden || !navigator.onLine)) return;
      const token = ++request.current.version;
      if (preference !== undefined) {
        changing.current = true;
        setSaving(true);
        setError(false);
      }
      try {
        const { data, error } = await browserSupabase()
          .rpc("sync_chat_presence", {
            p_contacts: ids ? ids.split(",") : [],
            p_visible: preference,
          })
          .single();
        if (token !== request.current.version) return;
        if (error || !data) throw error;
        setVisible(data.show_online);
        if (ids) setOnline(new Set(data.online_ids));
      } catch {
        if (token === request.current.version) {
          setOnline(new Set());
          if (preference !== undefined) setError(true);
        }
      } finally {
        if (preference !== undefined) {
          changing.current = false;
          setSaving(false);
        }
      }
    },
    [ids],
  );

  useEffect(() => {
    const requests = request.current;
    function update() {
      void sync();
    }
    function clear() {
      if (!changing.current) requests.version++;
      setOnline(new Set());
    }
    function visibility() {
      if (document.hidden) clear();
      else update();
    }
    update();
    const timer = window.setInterval(update, 15000);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", update);
    window.addEventListener("offline", clear);
    return () => {
      requests.version++;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", clear);
    };
  }, [sync]);

  return (
    <PresenceContext.Provider
      value={{ online, visible, saving, error, toggle: () => void sync(!visible) }}
    >
      {children}
    </PresenceContext.Provider>
  );
}

export function PresenceSwitch() {
  const presence = useContext(PresenceContext);
  if (!presence) return null;
  const { visible, saving, toggle, error } = presence;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={visible === true}
        disabled={saving || visible === null}
        onClick={toggle}
        className="inline-flex min-h-11 items-center gap-3 type-label text-ink disabled:opacity-60"
      >
        <span
          className={cn(
            "flex h-6 w-11 items-center rounded-full p-1",
            visible ? "bg-green-600" : "bg-zinc-500",
          )}
        >
          <span
            className={cn(
              "size-4 rounded-full bg-white motion-safe:transition-transform",
              visible && "translate-x-5",
            )}
          />
        </span>
        Mostrar quando estou online
      </button>
      {error && (
        <span role="alert" className="type-caption text-danger">
          Não foi possível salvar. Tente novamente.
        </span>
      )}
    </div>
  );
}

export function OnlineIndicator({ id, label = false }: { id: string; label?: boolean }) {
  const presence = useContext(PresenceContext);
  if (!presence?.online.has(id)) return null;
  if (label)
    return <span className="font-semibold text-green-400 claro:text-green-700">Online</span>;
  return (
    <span
      role="img"
      aria-label="Online"
      title="Online"
      className="absolute right-0 bottom-0 size-3.5 rounded-full border-2 border-surface bg-green-500"
    />
  );
}
