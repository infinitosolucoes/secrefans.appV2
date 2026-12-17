export type SandboxMethod = "pix" | "card";
export function sandboxMethods(mode: string | undefined): readonly SandboxMethod[] {
  if (mode === "card" || mode === "pix") return [mode];
  if (mode === "both") return ["pix", "card"];
  throw new Error("Selecione ADS_QA_METHOD=pix, card ou both.");
}
