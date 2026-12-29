import { readAudienceAgeStatus } from "@/features/age-gate/status";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  AGE_COOKIE,
  AGE_GATE_PATH,
  ageGateUrl,
  isAgeGateExempt,
  isAgeVerificationPublicPath,
} from "@/features/age-gate/constants";
import type { Database } from "@/types/database";
import { buildCsp, createNonce } from "@/lib/csp";
import { googleAnalyticsId } from "@/lib/google-analytics";
import { legacyPageRedirect } from "@/lib/seo";
import { isPaidPath, PAID_FEATURES_ENABLED } from "@/lib/launch";

const PROTECTED_PREFIXES = [
  "/empresa",
  "/inicio",
  "/assinaturas",
  "/biblioteca",
  "/checkout",
  "/pedido",
  "/carteira",
  "/mensagens",
  "/notificacoes",
  "/conta",
  "/eventos/minha-agenda",
  "/estudio",
  "/super-admin",
];

const isProtected = (path: string) =>
  PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Renova a sessão (cookies) e faz o primeiro filtro de rotas. A autorização definitiva
 * (papéis, MFA) é repetida no servidor (requireUser/requireStaffMfa) e no banco (RLS).
 */
export async function middleware(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") {
    const target = legacyPageRedirect(new URL(request.url));
    if (target) return NextResponse.redirect(target);
  }
  const path = request.nextUrl.pathname;
  if (path === "/robots.txt" || path === "/sitemap.xml") return NextResponse.next();

  // CSP com nonce novo a cada requisição: o Next lê o cabeçalho da requisição e aplica o nonce
  // nos próprios scripts; o navegador recebe a mesma política na resposta.
  const nonce = createNonce();
  const csp = buildCsp(nonce, {
    dev: process.env.NODE_ENV !== "production",
    localHttp:
      request.nextUrl.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(request.nextUrl.hostname),
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    googleAnalytics: Boolean(googleAnalyticsId()),
  });
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          for (const { name, value } of toSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const redirectTo = (target: string) => {
    const url = request.nextUrl.clone();
    const [pathname, query] = target.split("?");
    url.pathname = pathname ?? "/";
    url.search = query ? `?${query}` : "";
    const res = NextResponse.redirect(url);
    for (const c of response.cookies.getAll()) res.cookies.set(c);
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  if (path !== "/" && !isAgeGateExempt(path) && !path.startsWith("/api/imagem/")) {
    const ageState = await readAudienceAgeStatus(supabase);
    if (ageState === "off") {
      if (!user && !request.cookies.has(AGE_COOKIE)) {
        return redirectTo(ageGateUrl(path + request.nextUrl.search));
      }
    } else if (
      ageState !== "verified" &&
      !isAgeVerificationPublicPath(path) &&
      !(path === "/criar-conta" && !user)
    ) {
      return redirectTo(ageGateUrl(path + request.nextUrl.search));
    }
  }

  // A landing é para visitantes; quem já entrou vai direto para o início.
  if (user && path === "/") return redirectTo("/inicio");
  if (user && path === AGE_GATE_PATH) {
    const ageState = await readAudienceAgeStatus(supabase);
    if (ageState === "off") return redirectTo("/inicio");
  }

  if (!PAID_FEATURES_ENABLED && isPaidPath(path)) {
    return redirectTo(user ? "/inicio" : "/descobrir");
  }

  if (!user && isProtected(path)) {
    // Mantém a query (ex.: /checkout?tipo=ppv&id=…) para voltar ao mesmo item depois do login.
    return redirectTo(`/entrar?next=${encodeURIComponent(path + request.nextUrl.search)}`);
  }

  if (user && path.startsWith("/super-admin") && path !== "/super-admin/mfa") {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") return redirectTo("/super-admin/mfa");
  }

  if (user && (path === "/entrar" || path === "/criar-conta")) {
    return redirectTo("/inicio");
  }

  // Segue para a página com o nonce no cabeçalho da requisição (cookies renovados preservados).
  const visit = process.env.NEXT_PUBLIC_SHOPPING_ENABLED==="true" && !request.cookies.has("sf_visit") ? crypto.randomUUID() : null;
  if(visit) request.cookies.set("sf_visit",visit);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const final = NextResponse.next({ request: { headers: requestHeaders } });
  for (const c of response.cookies.getAll()) final.cookies.set(c);
  if(visit)final.cookies.set("sf_visit",visit,{httpOnly:true,sameSite:"lax",path:"/",maxAge:86400});
  final.headers.set("Content-Security-Policy", csp);
  return final;
}

export const config = {
  // Webhooks e cron são chamados por serviços (sem sessão nem cookie +18); autenticam por token.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|brand/|api/webhooks/|api/cron/).*)",
  ],
};
