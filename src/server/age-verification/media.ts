import { readAudienceAgeStatus } from "@/features/age-gate/status";
import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { POST_MEDIA_BUCKET } from "@/features/content/constants";
import { serverEnv } from "@/lib/env.server";
import { createServiceSupabase, type createServerSupabase } from "@/server/auth/supabase";

const key = () =>
  createHash("sha256")
    .update("secretfans:protected-media:v1:" + serverEnv().SUPABASE_SERVICE_ROLE_KEY)
    .digest();

function seal(path: string, viewer: string, expires: number) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(viewer));
  const data = Buffer.concat([cipher.update(JSON.stringify({ path, expires })), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

export function openMediaTicket(ticket: string, viewer: string): string | null {
  if (!/^[a-zA-Z0-9_-]{40,2000}$/.test(ticket)) return null;
  try {
    const buffer = Buffer.from(ticket, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), buffer.subarray(0, 12));
    decipher.setAAD(Buffer.from(viewer));
    decipher.setAuthTag(buffer.subarray(12, 28));
    const text = Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]).toString();
    const { path, expires } = JSON.parse(text) as { path: string; expires: number };
    return typeof path === "string" && expires > Date.now() ? path : null;
  } catch {
    return null;
  }
}

/** Emita endereços apenas para os caminhos já autorizados pela consulta com RLS. */
export async function authorizedMediaUrls(
  supabase: Awaited<ReturnType<typeof createServerSupabase>>,
  paths: string[],
  ttlSeconds: number,
): Promise<Map<string, string>> {
  if (!paths.length) return new Map();
  const ageState = await readAudienceAgeStatus(supabase);
  if (ageState === "off") {
    const { data } = await createServiceSupabase()
      .storage.from(POST_MEDIA_BUCKET)
      .createSignedUrls(paths, ttlSeconds);
    return new Map(
      (data ?? []).flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : [])),
    );
  }
  if (ageState !== "verified") return new Map();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Map();
  const expires = Date.now() + ttlSeconds * 1000;
  return new Map(paths.map((path) => [path, "/api/midia/" + seal(path, user.id, expires)]));
}
