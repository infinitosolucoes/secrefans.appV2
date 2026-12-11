export const THEME_COOKIE = "sf_theme";

export function resolveTheme(value?: string): "claro" | "neon" {
  return value === "claro" ? "claro" : "neon";
}
