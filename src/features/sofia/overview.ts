import { z } from "zod";
export const overview = z.object({
  config: z.object({
    enabled: z.boolean(),
    model: z.string(),
    daily_limit: z.number(),
    max_output_tokens: z.number(),
    prompt: z.string(),
    prompt_version: z.number(),
  }),
  metrics: z.object({
    attempts: z.number(),
    complete: z.number(),
    failed: z.number(),
    blocked: z.number(),
    cancelled: z.number(),
    unknown_usage: z.number(),
    input_tokens: z.number(),
    output_tokens: z.number(),
    estimated_cost: z.number(),
  }),
});
