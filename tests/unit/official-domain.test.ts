import { expect, it } from "vitest";
import { parsePublicEnv } from "@/lib/env";
import { legacyPageRedirect, SITE_ORIGIN } from "@/lib/seo";

const legacy = "https://secretfans-prd.vercel.app";

it("uses the official origin for links generated from the old configuration", () => {
  const site = (url: string) => parsePublicEnv({
    NEXT_PUBLIC_SITE_URL: url,
    NEXT_PUBLIC_SUPABASE_URL: "https://example.test",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "x".repeat(24),
  }).NEXT_PUBLIC_SITE_URL;
  expect(site(legacy + "/")).toBe(SITE_ORIGIN);
  expect(site("http://localhost:3000")).toBe("http://localhost:3000");
  expect(site("https://secretfans-hml.vercel.app")).toBe("https://secretfans-hml.vercel.app");
});

it("preserves paths and queries on the official host without redirecting callbacks", () => {
  const path = "/elaramya?aba=sobre";
  expect(legacyPageRedirect(new URL(legacy + path))?.href).toBe(SITE_ORIGIN + path);
  expect(legacyPageRedirect(new URL(legacy + "//example.test"))?.origin).toBe(SITE_ORIGIN);
  expect(legacyPageRedirect(new URL(SITE_ORIGIN + path))).toBeNull();
  for (const route of ["/auth/callback", "/api/cron/telegram", "/aviso-18/retorno"]) {
    expect(legacyPageRedirect(new URL(legacy + route))).toBeNull();
  }
});
