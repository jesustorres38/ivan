"use server";

import { redirectToLocale } from "@/i18n/redirect";
import { toLocale } from "@/i18n/routing";

import { homePathByRole } from "@/lib/auth/roles";
import { loginSchema } from "@/lib/auth/schema";
import { createClient } from "@/lib/supabase/server";

export type LoginError = "invalidCredentials" | "rateLimited" | "unexpected";

export type LoginState = {
  error?: LoginError;
  /** Para no obligar a escribir el email otra vez tras un error. */
  email?: string;
};

export async function signIn(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({
    email,
    password: formData.get("password") ?? "",
  });

  // Mismo mensaje para todo: no se revela si la cuenta existe ni qué campo falla.
  if (!parsed.success) {
    return { error: "invalidCredentials", email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    if (error.status === 429 || error.code === "over_request_rate_limit") {
      return { error: "rateLimited", email };
    }
    if (error.code === "invalid_credentials" || error.status === 400) {
      return { error: "invalidCredentials", email };
    }
    console.error("Error inesperado al iniciar sesión", {
      status: error.status,
      code: error.code,
    });
    return { error: "unexpected", email };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, locale")
    .eq("id", data.user.id)
    .maybeSingle();

  // Una cuenta sin perfil no debería existir: se cierra la sesión para no dejarla a medias.
  if (!profile) {
    await supabase.auth.signOut({ scope: "local" });
    console.error("Usuario sin perfil", { userId: data.user.id });
    return { error: "unexpected", email };
  }

  // En el idioma de su perfil, no en el de la URL: el que eligió en Ajustes, desde cualquier
  // dispositivo.
  return redirectToLocale(
    toLocale(profile.locale),
    homePathByRole[profile.role],
  );
}
