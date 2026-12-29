import "server-only";
import { z } from "zod";
import { createServiceSupabase } from "@/server/auth/supabase";

export const policyKey = "sofia_destiny_finops";
const price = z.number().finite().min(0).max(100000);
export const policySchema = z
  .object({
    model: z.string().regex(/^[\w.-]{1,100}$/),
    priceModel: z.string().regex(/^[\w.-]{1,100}$/),
    input: price.nullable(),
    output: price.nullable(),
    target: z.number().positive().max(100000000).nullable(),
  })
  .refine((p) => (p.input === null) === (p.output === null));
export type Policy = z.infer<typeof policySchema>;
const stored = z.object({
  policy: policySchema,
  history: z.array(
    z.object({ actor: z.string(), at: z.string(), reason: z.string(), policy: policySchema }),
  ),
});
export async function readPolicy() {
  const { data, error } = await createServiceSupabase()
    .from("platform_settings")
    .select("value,updated_at")
    .eq("key", policyKey)
    .abortSignal(AbortSignal.timeout(2500))
    .maybeSingle();
  if (error) throw new Error("Sofia settings unavailable");
  return data
    ? { ...stored.parse(data.value), revision: data.updated_at }
    : { policy: null, history: [], revision: "" };
}

export function ratesFor(policy: Policy | null, model: string): [number, number] | undefined {
  if (!policy || policy.priceModel !== model || policy.input === null || policy.output === null)
    return;
  return [policy.input, policy.output];
}

export async function runtimePolicy() {
  if (!process.env.DESTINY_AI_API_KEY?.trim()) return null;
  // Uma falha de leitura não deve trocar um modelo fixado pelo modo automático.
  return (await readPolicy()).policy;
}
