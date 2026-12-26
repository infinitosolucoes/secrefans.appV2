import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watchPage } from "@/lib/watch-page";
import { inboxVersion } from "@/features/support/constants";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("navigator", { onLine: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("não recarrega enquanto o pedido está pendente e limita o acompanhamento a 15 minutos", async () => {
  const refresh = vi.fn();
  const changed = vi.fn(async () => false);
  const stop = watchPage({ interval: 5000, duration: 900000, changed, refresh });
  await vi.advanceTimersByTimeAsync(910000);
  expect(changed).toHaveBeenCalledTimes(180);
  expect(refresh).not.toHaveBeenCalled();
  stop();
});

it("suspende em segundo plano e sem rede, sincroniza ao voltar e limpa listeners", async () => {
  const refresh = vi.fn();
  const changed = vi.fn(async () => true);
  const stop = watchPage({ interval: 8000, changed, refresh });
  Object.assign(document, { visibilityState: "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(24000);
  expect(changed).not.toHaveBeenCalled();
  Object.assign(document, { visibilityState: "visible" });
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(0);
  expect(refresh).toHaveBeenCalledTimes(1);
  Object.assign(navigator, { onLine: false });
  window.dispatchEvent(new Event("offline"));
  await vi.advanceTimersByTimeAsync(16000);
  expect(changed).toHaveBeenCalledTimes(1);
  Object.assign(navigator, { onLine: true });
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
  expect(refresh).toHaveBeenCalledTimes(2);
  stop();
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(16000);
  expect(changed).toHaveBeenCalledTimes(2);
});

it("limita o recurso ao servidor quando o Supabase falha", async () => {
  const refresh = vi.fn();
  const changed = vi.fn().mockRejectedValue(new Error("offline"));
  const stop = watchPage({ interval: 5000, changed, refresh });
  await vi.advanceTimersByTimeAsync(61000);
  expect(refresh).toHaveBeenCalledTimes(2);
  stop();
});

it("não sobrepõe consultas nem recarrega após desmontar", async () => {
  const refresh = vi.fn();
  let resolve!: (value: boolean) => void;
  const changed = vi.fn(() => new Promise<boolean>((done) => (resolve = done)));
  const stop = watchPage({ interval: 5000, changed, refresh });
  await vi.advanceTimersByTimeAsync(11000);
  expect(changed).toHaveBeenCalledTimes(1);
  stop();
  resolve(true);
  await vi.advanceTimersByTimeAsync(10000);
  expect(refresh).not.toHaveBeenCalled();
  expect(changed).toHaveBeenCalledTimes(1);
});

it("detecta respostas mesmo quando a primeira conversa permanece igual", () => {
  const first = { user_id: "a", updated_at: "1", awaiting_reply: true };
  const second = { ...first, user_id: "b" };
  const original = inboxVersion([first, second]);
  expect(inboxVersion([first, { ...second, updated_at: "2" }])).not.toBe(original);
  expect(inboxVersion([first, { ...second, awaiting_reply: false }])).not.toBe(original);
});
