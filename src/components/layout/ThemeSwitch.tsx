import { Moon, Sun } from "lucide-react";
import { cookies } from "next/headers";
import { resolveTheme, THEME_COOKIE } from "@/lib/theme";
import { setTheme } from "./theme-action";

export async function ThemeSwitch({ inline = false }: { inline?: boolean }) {
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value);
  const switchForm = (
    <form action={setTheme} aria-label="Tema" className="flex gap-1">
      <span className="sr-only">Tema</span>
      <button name="theme" value="claro" aria-pressed={theme === "claro"} className="theme-option">
        <Sun size={16} aria-hidden />
        Claro
      </button>
      <button name="theme" value="neon" aria-pressed={theme === "neon"} className="theme-option">
        <Moon size={16} aria-hidden />
        Neon
      </button>
    </form>
  );

  if (inline) return switchForm;

  return (
    <details className="sm:relative">
      <summary
        aria-label="Tema"
        className="grid size-11 cursor-pointer list-none place-items-center rounded-pill text-ink hover:bg-surface-alt [&::-webkit-details-marker]:hidden"
      >
        {theme === "claro" ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
      </summary>
      <div className="absolute right-3 z-40 mt-1 w-max max-w-[calc(100vw-1.5rem)] sm:right-0 rounded-md border border-border bg-surface p-1 shadow-elevated">
        {switchForm}
      </div>
    </details>
  );
}
