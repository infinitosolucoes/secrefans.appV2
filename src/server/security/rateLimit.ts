import "server-only";
import { RedisError, redisHttpError, redisReason, type RedisReason } from "./redisDiagnostics";
import { redisUnavailable, signal } from "./signals";
import { headers } from "next/headers";

/**
 * Limite de tentativas (janela fixa). Em produção usa o Upstash Redis (contador compartilhado por
 * todas as instâncias da Vercel); sem as variáveis do Upstash, cai no limitador em memória (dev e
 * instância única). Se o Upstash falhar, usa a memória para não derrubar o login.
 */
export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  hit(key: string): RateLimitResult;
}

export function createMemoryRateLimiter(
  limit: number,
  windowMs: number,
  now = () => Date.now(),
): RateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return {
    hit(key) {
      const t = now();
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= t) {
        buckets.set(key, { count: 1, resetAt: t + windowMs });
        if (buckets.size > 10_000)
          for (const [k, b] of buckets) if (b.resetAt <= t) buckets.delete(k);
        return { allowed: true, retryAfterSeconds: 0 };
      }
      bucket.count += 1;
      return {
        allowed: bucket.count <= limit,
        retryAfterSeconds: Math.ceil((bucket.resetAt - t) / 1000),
      };
    },
  };
}

export interface UpstashConfig {
  url: string;
  token: string;
  namespace?: string;
  fetchImpl?: typeof fetch;
}

/** Variáveis do Upstash (nomes da integração da Vercel ou do painel do Upstash). */
export function upstashFromEnv(env = process.env): UpstashConfig | null {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  // Produção e homologação usam a mesma instância. O escopo inclui a sonda do painel.
  const namespace = env.VERCEL_PROJECT_ID || env.APP_STAGE;
  return {
    url: url.replace(/\/$/, ""),
    token,
    ...(namespace && { namespace: `${namespace}:${env.VERCEL_ENV || "local"}` }),
  };
}

/** Janela fixa no Redis: INCR na chave da janela atual + expiração do tamanho da janela. */
export async function upstashHit(
  cfg: UpstashConfig,
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<RateLimitResult> {
  const windowIndex = Math.floor(now / windowMs);
  const prefix = cfg.namespace ? `rl:${cfg.namespace}` : "rl";
  const redisKey = `${prefix}:${key}:${windowIndex}`;
  const res = await (cfg.fetchImpl ?? fetch)(`${cfg.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["INCR", redisKey],
      ["PEXPIRE", redisKey, String(windowMs)],
    ]),
    signal: AbortSignal.timeout(1500),
    cache: "no-store",
  });
  if (!res.ok) throw redisHttpError(res.status);
  const data = (await res.json()) as Array<{ result?: number; error?: string }>;
  if (!Array.isArray(data) || data.length !== 2) throw new RedisError("response");
  for (const entry of data) {
    if (!entry?.error) continue;
    if (/NOAUTH|WRONGPASS|NOPERM|unauthorized|forbidden/i.test(entry.error))
      throw new RedisError("auth");
    if (/quota|limit exceeded|exceeded.*limit/i.test(entry.error)) throw new RedisError("quota");
    throw new RedisError("response");
  }
  const count = data[0]?.result;
  if (
    data[1]?.result !== 1 ||
    typeof count !== "number" ||
    !Number.isSafeInteger(count) ||
    count < 1
  )
    throw new RedisError("response");
  const resetAt = (windowIndex + 1) * windowMs;
  return {
    allowed: count <= limit,
    retryAfterSeconds: count <= limit ? 0 : Math.ceil((resetAt - now) / 1000),
  };
}

/** Exercita INCR e PEXPIRE sem tocar nas chaves dos usuários. */
export async function probeRedis(cfg = upstashFromEnv()): Promise<RedisReason | null> {
  if (!cfg) return "config";
  try {
    await upstashHit(cfg, "health:admin", Number.MAX_SAFE_INTEGER, 60_000);
    return null;
  } catch (error) {
    return redisReason(error);
  }
}

const POLICIES = {
  signup: { limit: 10, windowMs: 60_000 },
  age_verification: { limit: 6, windowMs: 15 * 60_000 },
  signin: { limit: 10, windowMs: 60_000 },
  forgot: { limit: 10, windowMs: 60_000 },
  checkout: { limit: 20, windowMs: 60_000 },
  message: { limit: 40, windowMs: 60_000 },
  withdrawal: { limit: 5, windowMs: 60_000 },
} as const;
export type RateLimitAction = keyof typeof POLICIES;

const memory = new Map<RateLimitAction, RateLimiter>();
const memoryFor = (action: RateLimitAction) => {
  let rl = memory.get(action);
  if (!rl) {
    rl = createMemoryRateLimiter(POLICIES[action].limit, POLICIES[action].windowMs);
    memory.set(action, rl);
  }
  return rl;
};

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Conta uma tentativa da ação para o sujeito (IP ou usuário). */
export async function hitRateLimit(
  action: RateLimitAction,
  subject: string,
): Promise<RateLimitResult> {
  const { limit, windowMs } = POLICIES[action];
  const key = `${action}:${subject}`;
  const cfg = upstashFromEnv();
  let reason: RedisReason = "config";
  if (cfg) {
    try {
      return await upstashHit(cfg, key, limit, windowMs);
    } catch (error) {
      reason = redisReason(error);
    }
  }
  if (process.env.VERCEL_ENV === "production") await redisUnavailable(reason);
  return memoryFor(action).hit(key);
}

const tooMany = (s: number) => `Muitas tentativas. Tente novamente em ${s}s.`;

/** Login, cadastro e senha: limite por IP. Retorna a mensagem de erro se excedeu. */
export async function checkAuthRateLimit(action: "signup" | "signin" | "forgot") {
  const ip = await clientIp();
  const r = await hitRateLimit(action, ip);
  if (!r.allowed) await signal("auth_limit", ip);
  return r.allowed ? null : tooMany(r.retryAfterSeconds);
}

/** Ações de usuário logado (checkout, mensagens, saques): limite por usuário. */
export async function checkUserRateLimit(action: RateLimitAction, userId: string) {
  const r = await hitRateLimit(action, userId);
  return r.allowed ? null : tooMany(r.retryAfterSeconds);
}
