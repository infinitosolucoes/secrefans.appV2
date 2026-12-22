import { expect, it, vi } from "vitest";
import { emailDomainStatus } from "../../src/server/security/emailDomain";

const error = (code: string) => Object.assign(new Error(code), { code });
const dns = () => ({
  resolveMx: vi.fn().mockResolvedValue([{ exchange: "mail.provider.com" }]),
  resolve4: vi.fn().mockRejectedValue(error("ENODATA")),
  resolve6: vi.fn().mockRejectedValue(error("ENODATA")),
});

it("checks only the normalized domain", async () => {
  const resolver = dns();
  expect(await emailDomainStatus("user+tag@Gmail.COM", resolver)).toBe("ok");
  expect(resolver.resolveMx).toHaveBeenCalledWith("gmail.com");
});

it.each(["example.com", "x.example.org", "my.test", "a-.com", "a".repeat(64) + ".com"])(
  "rejects reserved or invalid domain %s", async host => {
    expect(await emailDomainStatus("u@" + host, dns())).toBe("invalid");
  },
);

it("rejects unknown domains and null MX without fallback", async () => {
  const resolver = dns();
  resolver.resolveMx.mockRejectedValueOnce(error("ENOTFOUND"));
  expect(await emailDomainStatus("u@gmail.col", resolver)).toBe("invalid");
  resolver.resolveMx.mockResolvedValueOnce([{ exchange: "" }]);
  expect(await emailDomainStatus("u@nomail.com", resolver)).toBe("invalid");
  expect(resolver.resolve4).not.toHaveBeenCalled();
});

it("accepts implicit MX only with a usable address record", async () => {
  const resolver = dns();
  resolver.resolveMx.mockRejectedValue(error("ENODATA"));
  expect(await emailDomainStatus("u@site.com", resolver)).toBe("invalid");
  resolver.resolve6.mockResolvedValueOnce(["2001:db8::1"]);
  expect(await emailDomainStatus("u@site.com", resolver)).toBe("ok");
});

it("requests a retry on transient DNS failures", async () => {
  const resolver = dns();
  resolver.resolveMx.mockRejectedValueOnce(error("ETIMEOUT"));
  expect(await emailDomainStatus("u@site.com", resolver)).toBe("retry");
});
