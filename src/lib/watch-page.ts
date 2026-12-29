/** Consulta só enquanto a aba estiver visível. O servidor continua decidindo o que exibir. */
export function watchPage({
  interval,
  duration = Infinity,
  changed,
  refresh,
}: {
  interval: number;
  duration?: number;
  changed: (signal: AbortSignal) => Promise<boolean>;
  refresh: () => void;
}) {
  const deadline = Date.now() + duration;
  let lastRefresh = Date.now();
  let timer: ReturnType<typeof setTimeout>;
  let active: AbortController | undefined;

  function schedule() {
    if (Date.now() + interval <= deadline) timer = setTimeout(check, interval);
  }

  async function check() {
    if (active || document.visibilityState !== "visible" || !navigator.onLine) return;
    clearTimeout(timer);
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 10000);
    let needsRefresh: boolean;
    try {
      needsRefresh = await changed(controller.signal);
    } catch {
      // Se o acesso direto falhar, tenta pelo servidor sem repetir a cada consulta.
      needsRefresh = Date.now() - lastRefresh >= 30000 || Date.now() + interval > deadline;
    } finally {
      clearTimeout(timeout);
    }
    if (active !== controller) return;
    active = undefined;
    if (needsRefresh) {
      lastRefresh = Date.now();
      refresh();
    }
    schedule();
  }

  function pause() {
    clearTimeout(timer);
    active?.abort();
    active = undefined;
  }
  function resume() {
    pause();
    if (document.visibilityState === "visible" && navigator.onLine) void check();
  }
  schedule();
  document.addEventListener("visibilitychange", resume);
  window.addEventListener("online", resume);
  window.addEventListener("offline", pause);
  return () => {
    pause();
    document.removeEventListener("visibilitychange", resume);
    window.removeEventListener("online", resume);
    window.removeEventListener("offline", pause);
  };
}
