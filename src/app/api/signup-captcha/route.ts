import { serverEnv } from "@/lib/env.server";
import { signupChallenge } from "@/server/security/signupCaptcha";

export async function GET() {
  return Response.json(await signupChallenge(serverEnv().SUPABASE_SERVICE_ROLE_KEY), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
