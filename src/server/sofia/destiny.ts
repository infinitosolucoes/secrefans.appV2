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

export async function destinyModel(signal: AbortSignal, selected = "auto") {
  const key = process.env.DESTINY_AI_API_KEY?.trim();
  if (!key) return undefined;
  const fixed = process.env.DESTINY_AI_MODEL?.trim();
  if (fixed && !/^[a-zA-Z0-9._-]{1,100}$/.test(fixed)) throw new Error("Invalid Destiny model");
  if (fixed) return fixed;
  if (selected !== "auto") {
    if (!priorities.some((pattern) => pattern.test(selected)))
      throw new Error("Invalid Destiny model");
    return selected;
  }
  if (cached && cached.expires > Date.now()) return cached.model;
  const model = chooseModel(await destinyCatalog(signal));
  console.info("sofia.destiny.model", model);
  cached = { model, expires: Date.now() + 300000 };
  return model;
}

export async function destinyCatalog(signal: AbortSignal) {
  const key = process.env.DESTINY_AI_API_KEY?.trim();
  if (!key) return [];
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
  const ids = catalog.parse(await response.json()).data.map((item) => item.id);
  return [
    ...new Set(
      ids.filter((id) => id.length <= 100 && priorities.some((pattern) => pattern.test(id))),
    ),
  ].sort();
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
