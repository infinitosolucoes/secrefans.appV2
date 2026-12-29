import type { Metadata } from "next";

export const SITE_ORIGIN = "https://www.secretfans.app.br";
export const SITE_HOST = new URL(SITE_ORIGIN).host;
const LEGACY_HOST = "secretfans-prd.vercel.app";

export function publicSiteUrl(value: string): string {
  return new URL(value).hostname === LEGACY_HOST ? SITE_ORIGIN : value;
}

export function legacyPageRedirect(url: URL): URL | null {
  // Existing callbacks need the cookies set on the original host.
  if (
    url.hostname !== LEGACY_HOST ||
    /^\/(api|auth|_next|aviso-18\/retorno)(\/|$)/.test(url.pathname)
  ) return null;
  const target = new URL(SITE_ORIGIN);
  target.pathname = url.pathname;
  target.search = url.search;
  return target;
}
export const SITE_NAME = "SecretFans";
export const SITE_TITLE = "SecretFans | Plataforma para criadores de conteúdo e fãs";
export const SITE_DESCRIPTION =
  "Crie uma conta gratuita no SecretFans para publicar fotos e vídeos ou acompanhar criadores. Plataforma +18 com verificação de identidade para criadores.";

export const GETTING_STARTED_PATH = "/como-comecar";
export const INDEXABLE_PATHS = ["/", GETTING_STARTED_PATH];

export function publicPageMetadata({
  host,
  path,
  title,
  description,
}: {
  host: string | null;
  path: string;
  title: string;
  description: string;
}): Metadata {
  const url = new URL(path, SITE_ORIGIN).href;
  const image = `${SITE_ORIGIN}/brand/logo-cadeado-horizontal.png`;
  const index = host === SITE_HOST;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index, follow: index },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url,
      siteName: SITE_NAME,
      title,
      description,
      images: [{ url: image, width: 470, height: 130, alt: SITE_NAME }],
    },
    twitter: { card: "summary", title, description, images: [image] },
  };
}
