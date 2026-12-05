import "server-only";
import { cache } from "react";
import { createServerSupabase } from "@/server/auth/supabase";

export interface AppRelease {
  id: string;
  version: string;
  title: string;
  items: string[];
  status: "draft" | "published";
  published_at: string | null;
}

const COLUMNS = "id, version, title, items, status, published_at";

/** Versões publicadas, da mais recente para a mais antiga (RLS já esconde os rascunhos). */
export const getPublishedReleases = cache(async (): Promise<AppRelease[]> => {
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from("app_releases")
      .select(COLUMNS)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(100);
    if (error) return [];
    return (data ?? []) as AppRelease[];
  } catch {
    return [];
  }
});

/** Versão atual = a publicada mais recentemente; null se nada foi publicado. */
export async function getCurrentRelease(): Promise<AppRelease | null> {
  return (await getPublishedReleases())[0] ?? null;
}

/** Todas (inclui rascunhos), só para o admin: a RLS libera para settings.read com MFA. */
export async function getAllReleases(): Promise<AppRelease[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("app_releases")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []) as AppRelease[];
}
