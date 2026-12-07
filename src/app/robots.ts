import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { SITE_HOST, SITE_ORIGIN } from "@/lib/seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const isOfficialDomain = (await headers()).get("host") === SITE_HOST;
  if (!isOfficialDomain) return { rules: { userAgent: "*", disallow: "/" } };

  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
