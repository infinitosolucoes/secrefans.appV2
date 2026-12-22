// Server-side signup only. Snapshot from disposable-email-domains/disposable-email-domains (CC0).
import domains from "./disposable-domains.json";

const blocked = new Set(domains);

export function isDisposableEmail(email: string): boolean {
  const labels = email.trim().toLowerCase().split("@").pop()!.replace(/\.+$/, "").split(".");
  while (labels.length > 1) {
    if (blocked.has(labels.join("."))) return true;
    labels.shift();
  }
  return false;
}
