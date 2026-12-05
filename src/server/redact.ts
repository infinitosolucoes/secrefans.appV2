import "server-only";

/** Mascara segredos em texto que vai para log ou serviço externo. */
const MAX_MESSAGE = 200;

export function redact(text: string): string {
  return (
    text
      // Query string de URL pode carregar token.
      .replace(/\?[^\s"']*/g, "?[redacted]")
      // Header de autorização.
      .replace(/\b(Bearer|Basic)\s+\S+/gi, "$1 [redacted]")
      // Token do Telegram (id:segredo) e qualquer sequência longa de chave (Asaas, JWT, Resend...).
      .replace(/\d{6,}:[A-Za-z0-9_-]{20,}/g, "[redacted]")
      .replace(/[A-Za-z0-9_.$-]{24,}/g, "[redacted]")
      .slice(0, MAX_MESSAGE)
  );
}
