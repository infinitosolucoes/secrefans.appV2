import "server-only";

export const GEMINI_FLASH_LITE = "google/gemini-2.5-flash-lite";

export function sofiaModelOverride(env = process.env) {
  if (env.APP_STAGE === "producao" && env.VERCEL_ENV === "production" &&
      env.SOFIA_PRODUCTION_MODEL === GEMINI_FLASH_LITE) return GEMINI_FLASH_LITE;
  if (
    env.APP_STAGE === "hml" &&
    env.VERCEL_ENV === "preview" &&
    env.SOFIA_PREVIEW_MODEL === GEMINI_FLASH_LITE
  ) {
    return GEMINI_FLASH_LITE;
  }
  return undefined;
}
