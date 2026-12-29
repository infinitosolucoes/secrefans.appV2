import { isDisposableEmail } from "@/features/identity/disposable";

const protectedHosts = new Set([
  "gmail.com",
  "outlook.com",
  "outlook.com.br",
  "hotmail.com",
  "live.com",
  "live.com.pt",
  "icloud.com",
  "yahoo.com",
  "yahoo.com.br",
  "proton.me",
  "protonmail.com",
  "uol.com.br",
  "bol.com.br",
  "terra.com.br",
  "secretfans.app.br",
  "com.br",
  "org.br",
  "co.uk",
  "com.pt",
]);

export function newDomains(text: string) {
  const list = new Set(text.trim().split(/\s+/));
  if (list.size < 9000 || list.size > 30000 || !list.has("guerrillamailblock.com")) {
    throw new Error("Unexpected blocklist size or source");
  }
  return [...list].filter(
    (d) =>
      d.length <= 253 &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) &&
      d
        .split(".")
        .every(
          (part) => !!part && part.length <= 63 && !part.startsWith("-") && !part.endsWith("-"),
        ) &&
      !protectedHosts.has(d) &&
      !isDisposableEmail("test@" + d),
  );
}

export async function domainCandidates() {
  const response = await fetch(
    "https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf",
    {
      signal: AbortSignal.timeout(10000),
      redirect: "error",
      cache: "no-store",
    },
  );
  if (!response.ok || Number(response.headers.get("content-length")) > 1500000) throw new Error();
  const text = await response.text();
  if (text.length > 1500000) throw new Error();
  return newDomains(text);
}
