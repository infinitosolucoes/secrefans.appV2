import { z } from "zod";

export const VERSION_RE = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;
export const MAX_ITEMS = 30;
export const MAX_ITEM_LENGTH = 300;

/** Uma novidade por linha; ignora linhas vazias e o marcador de lista ("-", "*", "•"). */
export function parseItems(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*•]\s+/, "").trim())
    .filter(Boolean);
}

/** Ordem de versões "1.10.0" > "1.2.0" (comparação numérica, não de texto). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export const releaseFormSchema = z.object({
  id: z.uuid().optional(),
  version: z.string().trim().regex(VERSION_RE, "Use o formato 1.2.3."),
  title: z.string().trim().min(3, "Título muito curto.").max(120, "Máximo de 120 caracteres."),
  items: z
    .array(
      z.string().max(MAX_ITEM_LENGTH, `Cada novidade tem no máximo ${MAX_ITEM_LENGTH} caracteres.`),
    )
    .max(MAX_ITEMS, `No máximo ${MAX_ITEMS} novidades.`),
  publish: z.boolean(),
  reason: z.string().trim().min(5, "Informe o motivo (mín. 5 caracteres).").max(300),
});
export type ReleaseFormInput = z.infer<typeof releaseFormSchema>;
