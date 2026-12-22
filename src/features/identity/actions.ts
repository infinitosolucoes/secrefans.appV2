"use server";

import { readAudienceAgeStatus } from "@/features/age-gate/status";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { emailDomainStatus } from "@/server/security/emailDomain";
import { isDisposableEmail } from "./disposable";
import { serverEnv } from "@/lib/env.server";
import { signupSignature } from "@/server/security/signupCaptcha";
import { createServiceSupabase, createServerSupabase } from "@/server/auth/supabase";
import { getSessionUser } from "@/server/auth/session";
import { signal } from "@/server/security/signals";
import { checkAuthRateLimit, clientIp } from "@/server/security/rateLimit";
import { publicEnv } from "@/lib/env";
import { SITE_HOST, SITE_ORIGIN } from "@/lib/seo";
import { approvedSignupProof } from "@/server/age-verification/proof";
import {
  CONSENT_VERSION,
  flattenErrors,
  forgotSchema,
  profileSchema,
  resetSchema,
  safeNextPath,
  signInSchema,
  signUpSchema,
  type FieldErrors,
} from "./schemas";

export interface FormState {
  ok?: boolean;
  message?: string;
  errors?: FieldErrors;
  values?: Record<string, string>;
}

const formValues = (fd: FormData, keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")]));

async function authCallbackUrl(next: "/empresa" | "/inicio" | "/estudio/verificacao" | "/redefinir-senha") {
  const host = (await headers()).get("host");
  // The PKCE verifier cookie belongs to the host that starts the email flow.
  const origin = host === SITE_HOST ? SITE_ORIGIN : publicEnv().NEXT_PUBLIC_SITE_URL;
  // The official domains allow the existing signup callback with next=/inicio.
  // After PKCE, the callback routes a business signup to its onboarding screen.
  const official = origin === SITE_ORIGIN;
  const destination = official && next === "/empresa" ? "/inicio" : next;
  return `${origin}/auth/callback?next=${destination}`;
}

export async function signUpAction(_: FormState, fd: FormData): Promise<FormState> {
  const values = formValues(fd, ["email", "handle", "displayName", "intent"]);
  const limited = await checkAuthRateLimit("signup");
  if (limited) return { message: limited, values };

  const parsed = signUpSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: flattenErrors(parsed.error), values };
  const input = parsed.data;
  if (isDisposableEmail(input.email)) {
    return { errors: { email: "Use um e-mail permanente para criar sua conta." }, values };
  }
  const signature = await signupSignature(fd.get("altcha"), serverEnv().SUPABASE_SERVICE_ROLE_KEY);
  if (!signature) return { message: "Confirme o CAPTCHA para continuar.", values };

  const supabase = await createServerSupabase();
  if(input.intent==="business" && process.env.NEXT_PUBLIC_SHOPPING_ENABLED!=="true") return {message:"Cadastro empresarial indisponível.",values};
  const ageState = await readAudienceAgeStatus(supabase);
  const ageProof = ageState === "required" ? await approvedSignupProof() : null;
  if (ageState !== "off" && !ageProof) {
    return {
      message: "Verifique sua idade antes de criar a conta. Atualize a página para continuar.",
      values,
    };
  }
  const { data: available } = await supabase.rpc("handle_available", { p_handle: input.handle });
  if (!available) return { errors: { handle: "Este nome de usuário já está em uso." }, values };

  const labels = input.email.slice(input.email.lastIndexOf("@") + 1).toLowerCase().split(".");
  const { data: blocked, error: lookupError } = await createServiceSupabase().rpc("sf_domain_blocked", {
    p_domains: labels.slice(0, -1).map((_, i) => labels.slice(i).join(".")),
  });
  if (lookupError) return { message: "Não foi possível validar o e-mail. Tente novamente.", values };
  if (blocked) return { errors: { email: "Use um e-mail permanente para criar sua conta." }, values };
  const domain = await emailDomainStatus(input.email);
  if (domain === "invalid") {
    return { errors: { email: "Este domínio não recebe e-mails. Confira o endereço digitado." }, values };
  }
  if (domain === "retry") {
    return { message: "Não foi possível verificar o domínio do e-mail agora. Tente novamente em instantes.", values };
  }

  const consents = [
    { type: "terms", version: input.termsVersion },
    { type: "privacy", version: input.privacyVersion },
    { type: "age_18", version: CONSENT_VERSION },
    ...(input.marketing ? [{ type: "marketing", version: CONSENT_VERSION }] : []),
  ];

  const { data: ticket, error: claimError } = await createServiceSupabase().rpc("claim_signup_captcha", {
    p_signature: signature, p_email: input.email,
  });
  if (claimError || !ticket) return { message: "Refaça o CAPTCHA e tente novamente.", values };

  const { error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: await authCallbackUrl(
        input.intent === "business" ? "/empresa" : input.intent === "creator" ? "/estudio/verificacao" : "/inicio",
      ),
      data: {
        signup_ticket: ticket,
        handle: input.handle,
        display_name: input.displayName,
        business_intent: input.intent === "business",
        creator_intent: input.intent === "creator",
        consents,
        ...(ageProof ? { audience_age_proof: ageProof } : {}),
      },
    },
  });
  if (error) {
    return {
      message:
        error.code === "weak_password"
          ? "Senha fraca. Escolha outra."
          : "Não foi possível criar a conta. Tente novamente.",
      values,
    };
  }
  await signal("signup", await clientIp());
  // Resposta idêntica para e-mail novo ou já cadastrado (evita enumeração de contas).
  redirect(`/confirmar-email?email=${encodeURIComponent(input.email)}`);
}

export async function signInAction(_: FormState, fd: FormData): Promise<FormState> {
  const values = formValues(fd, ["email", "next"]);
  const limited = await checkAuthRateLimit("signin");
  if (limited) return { message: limited, values };

  const parsed = signInSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: flattenErrors(parsed.error), values };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    await signal("login_failed", await clientIp());
    const message =
      error.code === "email_not_confirmed"
        ? "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada."
        : "E-mail ou senha incorretos.";
    return { message, values };
  }
  redirect(safeNextPath(parsed.data.next));
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut({ scope: "global" });
  revalidatePath("/", "layout");
  redirect("/entrar");
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const limited = await checkAuthRateLimit("forgot");
  if (limited) return { message: limited };
  const parsed = forgotSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: flattenErrors(parsed.error) };

  const supabase = await createServerSupabase();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: await authCallbackUrl("/redefinir-senha"),
  });
  return {
    ok: true,
    message: "Se houver uma conta com este e-mail, enviaremos um link para redefinir a senha.",
  };
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: flattenErrors(parsed.error) };

  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { message: "Link expirado. Solicite uma nova redefinição de senha." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      message:
        error.code === "same_password"
          ? "A nova senha precisa ser diferente da atual."
          : "Não foi possível alterar a senha.",
    };
  }
  await supabase.auth.signOut({ scope: "others" });
  redirect("/inicio?senha=alterada");
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getSessionUser();
  if (!user) redirect("/entrar");
  const values = formValues(fd, ["handle", "displayName", "bio", "visibility"]);
  const parsed = profileSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { errors: flattenErrors(parsed.error), values };

  const supabase = await createServerSupabase();
  if (parsed.data.handle !== user.handle) {
    const { data: available } = await supabase.rpc("handle_available", {
      p_handle: parsed.data.handle,
    });
    if (!available) return { errors: { handle: "Este nome de usuário já está em uso." }, values };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      handle: parsed.data.handle,
      display_name: parsed.data.displayName,
      bio: parsed.data.bio,
      visibility: parsed.data.visibility,
    })
    .eq("id", user.id);
  if (error) {
    return {
      message:
        error.code === "23505"
          ? "Este nome de usuário já está em uso."
          : "Não foi possível salvar o perfil.",
      values,
    };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil atualizado.", values };
}
