import { GETTING_STARTED_PATH } from "@/lib/seo";

/** Cookie que registra a autodeclaração de maioridade do visitante (não é verificação de idade). */
export const AGE_COOKIE = "sf_maior18";
export const AGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const AGE_GATE_PATH = "/aviso-18";

/**
 * Caminhos acessíveis sem a confirmação: o próprio aviso, textos legais e os links
 * que chegam por e-mail (confirmação de conta e redefinição de senha).
 */
const EXEMPT_PREFIXES = [
  AGE_GATE_PATH,
  "/termos",
  "/privacidade",
  "/auth/",
  "/confirmar-email",
  "/redefinir-senha",
  "/conta-suspensa",
  "/api/imagem",
  "/api/midia",
  "/api/signup-captcha",
];

export function isAgeGateExempt(path: string): boolean {
  return (
    path === GETTING_STARTED_PATH ||
    EXEMPT_PREFIXES.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : `${p}/`))
  );
}

export function isAgeVerificationPublicPath(path: string) {
  return [
    "/aviso-18",
    "/entrar",
    "/entrar/codigo",
    "/esqueci-senha",
    "/conta/seguranca",
    "/api/imagem/",
  ].some((value) => (value.endsWith("/") ? path.startsWith(value) : path === value));
}

export function safeAgeReturn(next: string | null | undefined, fallback = "/inicio") {
  if (
    !next ||
    next.length > 512 ||
    !next.startsWith("/") ||
    /^\/[/\\]/.test(next) ||
    next.includes("\\") ||
    Array.from(next).some((char) => char.charCodeAt(0) <= 32) ||
    next.startsWith(AGE_GATE_PATH)
  )
    return fallback;
  return next;
}

export function ageGateUrl(next: string, status?: string) {
  const query = new URLSearchParams({ next: safeAgeReturn(next) });
  if (status) query.set("status", status);
  return AGE_GATE_PATH + "?" + query;
}
