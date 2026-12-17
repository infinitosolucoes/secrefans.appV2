"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE } from "@/lib/theme";

export async function setTheme(formData: FormData) {
  const theme = formData.get("theme");
  if (theme !== "claro" && theme !== "neon") return;

  (await cookies()).set(THEME_COOKIE, theme, {
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
