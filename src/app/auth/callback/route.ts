import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/server/auth/supabase";
import { safeNextPath } from "@/features/identity/schemas";

/** Troca o código PKCE (confirmação de e-mail, recuperação de senha) por sessão. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));

  if (code) {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // This hint only selects a landing page. The business area checks ownership.
      const business = next === "/inicio" &&
        process.env.NEXT_PUBLIC_SHOPPING_ENABLED === "true" &&
        data.user?.user_metadata.business_intent === true;
      return NextResponse.redirect(new URL(business ? "/empresa" : next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/entrar?erro=link-invalido", url.origin));
}
