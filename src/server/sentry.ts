import "server-only";
import * as Sentry from "@sentry/nextjs";
import type { ErrorEvent } from "@sentry/nextjs";
import { redact } from "./redact";

/**
 * Sentry só no servidor (Node), ligado por SENTRY_DSN; sem a variável nada é enviado.
 * Plataforma +18: nada de dados pessoais. `dataCollection` desliga usuário, cookies, cabeçalhos,
 * corpos, query string e dados de banco; sem breadcrumbs (traziam URLs e logs) nem tracing; o
 * beforeSend ainda remove request/user e mascara as mensagens com o mesmo `redact` do log.
 */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.request;
  delete event.user;
  delete event.breadcrumbs;
  if (event.message) event.message = redact(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = redact(ex.value);
  }
  for (const ex of event.exception?.values ?? []) {
    for (const f of ex.stacktrace?.frames ?? []) delete f.vars;
  }
  return event;
}

let started = false;

export function initSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  if (started || !dsn) return;
  started = true;
  Sentry.init({
    dsn,
    environment: process.env.APP_STAGE || "producao",
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    // v11 coleta por padrão usuário, cookies, cabeçalhos, corpos e parâmetros: desliga tudo.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    },
    beforeSend: scrubEvent,
    beforeBreadcrumb: () => null,
  });
}

/** Envia ao Sentry um erro já mascarado (nunca o objeto original). */
export function sendToSentry(
  tag: string,
  name: string,
  message: string,
  context: Record<string, unknown>,
): void {
  if (!Sentry.getClient()) return;
  const safe = new Error(message);
  safe.name = name;
  Sentry.captureException(safe, { tags: { tag }, extra: context });
}
