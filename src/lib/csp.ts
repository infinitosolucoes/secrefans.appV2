/**
 * Content-Security-Policy com nonce por requisição (gerada no middleware).
 * Scripts autorizados pelo nonce podem carregar dependências via 'strict-dynamic'.
 * Sem 'unsafe-inline' para scripts.
 * Estilos: 'unsafe-inline' continua (atributos style do React); não executa código.
 */
export function buildCsp(
  nonce: string,
  opts: { dev: boolean; supabaseUrl: string; googleAnalytics?: boolean; localHttp?: boolean },
) {
  const supabase = opts.supabaseUrl.replace(/\/$/, "");
  const supabaseWs = supabase.replace(/^http/, "ws");
  const analytics = opts.googleAnalytics
    ? " https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com"
    : "";
  return [
    "default-src 'self'",
    "worker-src 'self' blob:",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabase}${analytics}`,
    `media-src 'self' blob: ${supabase}`,
    "font-src 'self' data:",
    `connect-src 'self' ${supabase} ${supabaseWs}${analytics}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(opts.dev || opts.localHttp ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

/** Nonce aleatório (128 bits) em base64, gerado com a Web Crypto (funciona no middleware). */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
