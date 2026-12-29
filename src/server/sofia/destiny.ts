import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { z } from "zod";

const baseURL = "https://api.destinyai.com.br/v1";
const catalog = z.object({ data: z.array(z.object({ id: z.string() })) });
const priorities = [
  /^gemini-[\d.]+-flash(?:-low)?$/,
  /^gemini-[\d.]+-flash-lite$/,
  /^gemini-[\d.]+-flash-preview$/,
  /^claude-haiku-[\d-]+$/,
  /^claude-sonnet-[\d-]+$/,
];

export function chooseModel(ids: string[]) {
  const sorted = [...ids].sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  for (const pattern of priorities) {
    const match = sorted.find((id) => pattern.test(id));
    if (match) return match;
  }
  throw new Error("Destiny AI has no compatible support model");
}

let cached: { model: string; expires: number } | undefined;

export async function destinyModel(signal: AbortSignal) {
  const key = process.env.DESTINY_AI_API_KEY?.trim();
  if (!key) return undefined;
  const fixed = process.env.DESTINY_AI_MODEL?.trim();
  if (fixed && !/^[a-zA-Z0-9._-]{1,100}$/.test(fixed)) throw new Error("Invalid Destiny model");
  if (cached && cached.expires > Date.now()) return cached.model;
  if (fixed) return fixed;
  const response = await fetch(baseURL + "/models", {
    headers: { Authorization: "Bearer " + key },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
  });
  if (!response.ok)
    throw Object.assign(new Error("Destiny AI catalog unavailable"), {
      statusCode: response.status,
    });
  const model = chooseModel(catalog.parse(await response.json()).data.map((item) => item.id));
  console.info("sofia.destiny.model", model);
  cached = { model, expires: Date.now() + 300000 };
  return model;
}

export function destinyProvider() {
  const key = process.env.DESTINY_AI_API_KEY?.trim();
  if (!key) throw new Error("Missing Destiny AI key");
  return createAnthropic({
    apiKey: key,
    baseURL,
    fetch: (url, init) => fetch(url, { ...init, redirect: "error", cache: "no-store" }),
  });
}
