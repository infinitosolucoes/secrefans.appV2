import { Resolver } from "node:dns/promises";

type Status = "ok" | "invalid" | "retry";
type MailDns = {
  resolveMx: (domain: string) => Promise<{ exchange: string }[]>;
  resolve4: (domain: string) => Promise<string[]>;
  resolve6: (domain: string) => Promise<string[]>;
};

function dnsCode(error: unknown) {
  return error instanceof Error && "code" in error ? error.code : undefined;
}

// Called only after syntax validation. DNS can establish routing, not mailbox ownership.
export async function emailDomainStatus(
  email: string,
  dns: MailDns = new Resolver({ timeout: 2000, tries: 2 }),
): Promise<Status> {
  const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase();
  if (domain.length > 253 || domain.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ||
      /(?:^|\.)(?:localhost|local|test|invalid|example|example\.(?:com|net|org))$/.test(domain)) {
    return "invalid";
  }
  try {
    const records = await dns.resolveMx(domain);
    // RFC 7505: a null MX explicitly declines mail.
    if (records.length) return records.some(r => r.exchange && r.exchange !== ".") ? "ok" : "invalid";
  } catch (error) {
    if (dnsCode(error) === "ENOTFOUND") return "invalid";
    if (dnsCode(error) !== "ENODATA") return "retry";
  }

  // RFC 5321 §5.1: in the absence of MX records, try the domain itself.
  const addresses = await Promise.allSettled([dns.resolve4(domain), dns.resolve6(domain)]);
  if (addresses.some(r => r.status === "fulfilled" && r.value.length)) return "ok";
  return addresses.some(r => r.status === "rejected" &&
    !["ENODATA", "ENOTFOUND"].includes(String(dnsCode(r.reason)))) ? "retry" : "invalid";
}
