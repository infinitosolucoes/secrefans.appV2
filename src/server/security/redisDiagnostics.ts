export const redisReasons = {
  config: "URL ou token REST ausente",
  timeout: "Tempo de resposta excedido (1,5 s)",
  auth: "Credenciais inválidas ou sem permissão",
  quota: "Limite de uso do Redis atingido",
  unavailable: "Serviço indisponível",
  network: "Falha de conexão",
  response: "Resposta inesperada do Redis",
} as const;

export type RedisReason = keyof typeof redisReasons;

export class RedisError extends Error {
  constructor(readonly reason: RedisReason) {
    super(redisReasons[reason]);
  }
}

export function redisReason(error: unknown): RedisReason {
  if (error instanceof RedisError) return error.reason;
  if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))
    return "timeout";
  return error instanceof SyntaxError ? "response" : "network";
}

export function redisHttpError(status: number) {
  if (status === 401 || status === 403) return new RedisError("auth");
  if (status === 408 || status === 504) return new RedisError("timeout");
  if (status === 429) return new RedisError("quota");
  return new RedisError(status >= 500 ? "unavailable" : "response");
}
