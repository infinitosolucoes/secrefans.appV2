import { afterEach, expect, it, vi } from "vitest";
import { ReadReceipts } from "@/features/messages/RealtimeRefresher";

const { rpc, refresh, effect } = vi.hoisted(() => ({
  rpc: vi.fn().mockResolvedValue({ error: null }),
  refresh: vi.fn(),
  effect: vi.fn(),
}));
vi.mock("react", () => ({ useEffect: effect }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/supabase-browser", () => ({ browserSupabase: () => ({ rpc }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("aguarda visibilidade e foco e confirma uma vez apenas os IDs carregados", async () => {
  const doc = Object.assign(new EventTarget(), { visibilityState: "hidden", hasFocus: (): boolean => true });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", new EventTarget());
  ReadReceipts({ conversationId: "chat", pendingIds: ["a", "b"] });
  const cleanup = effect.mock.calls[0]![0]();
  window.dispatchEvent(new Event("focus"));
  doc.hasFocus = () => false;
  doc.visibilityState = "visible";
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(rpc).not.toHaveBeenCalled();
  doc.hasFocus = () => true;
  window.dispatchEvent(new Event("focus"));
  doc.dispatchEvent(new Event("visibilitychange"));
  await Promise.resolve();
  expect(rpc).toHaveBeenCalledExactlyOnceWith("mark_messages_read", {
    p_conversation_id: "chat",
    p_ids: ["a", "b"],
  });
  expect(refresh).toHaveBeenCalledOnce();
  cleanup();
});
