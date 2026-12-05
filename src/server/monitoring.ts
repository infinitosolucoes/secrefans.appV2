import "server-only";

/**
 * Relato de erros do servidor. Hoje escreve uma linha JSON em console.error (a Vercel guarda e
 * permite alerta por busca/log drain). É o único ponto de saída: para ligar o Sentry ou outro
 * serviço depois, basta enviar daqui, sem mexer nos chamadores.
 *
 * Nunca grava o objeto de erro inteiro nem o stack: mensagens de bibliotecas podem trazer a URL da
 * Bot API (com o token), chaves do Asaas ou trechos de linhas do banco. Só entram nome, código e
 * uma mensagem curta com sequências longas de caracteres de segredo mascaradas.
 */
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

export interface ErrorContext {
  [key: string]: string | number | boolean | null | undefined;
}

/** `tag` diz onde ocorreu (ex.: "webhook.asaas", "cron.conciliar"); `context` só com dados não sensíveis. */
export function reportError(tag: string, err: unknown, context: ErrorContext = {}): void {
  const e = err instanceof Error ? err : null;
  const code = (err as { code?: unknown } | null)?.code;
  try {
    console.error(
      JSON.stringify({
        level: "error",
        tag,
        name: e?.name ?? typeof err,
        code: typeof code === "string" || typeof code === "number" ? code : undefined,
        message: redact(e ? e.message : String(err ?? "")),
        ...context,
      }),
    );
  } catch {
    // Relatar erro nunca pode derrubar a requisição.
  }
}
