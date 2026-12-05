import "server-only";
import { redact } from "./redact";
import { sendToSentry } from "./sentry";

export { redact };

/**
 * Relato de erros do servidor. Hoje escreve uma linha JSON em console.error (a Vercel guarda e
 * permite alerta por busca/log drain) e, com SENTRY_DSN, envia ao Sentry (src/server/sentry.ts) o
 * mesmo erro já mascarado. É o único ponto de saída: os chamadores não conhecem o serviço.
 *
 * Nunca grava o objeto de erro inteiro nem o stack: mensagens de bibliotecas podem trazer a URL da
 * Bot API (com o token), chaves do Asaas ou trechos de linhas do banco. Só entram nome, código e
 * uma mensagem curta com sequências longas de caracteres de segredo mascaradas.
 */
export interface ErrorContext {
  [key: string]: string | number | boolean | null | undefined;
}

/** `tag` diz onde ocorreu (ex.: "webhook.asaas", "cron.conciliar"); `context` só com dados não sensíveis. */
export function reportError(tag: string, err: unknown, context: ErrorContext = {}): void {
  const e = err instanceof Error ? err : null;
  const code = (err as { code?: unknown } | null)?.code;
  const name = e?.name ?? typeof err;
  const message = redact(e ? e.message : String(err ?? ""));
  try {
    console.error(
      JSON.stringify({
        level: "error",
        tag,
        name,
        code: typeof code === "string" || typeof code === "number" ? code : undefined,
        message,
        ...context,
      }),
    );
  } catch {
    // Relatar erro nunca pode derrubar a requisição.
  }
  try {
    sendToSentry(tag, name, message, {
      ...context,
      code: typeof code === "string" ? code : undefined,
    });
  } catch {
    // Idem: o serviço externo nunca derruba a requisição.
  }
}
