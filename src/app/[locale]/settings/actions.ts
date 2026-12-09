"use server";

import { redirectTo, redirectToLocale } from "@/i18n/redirect";
import { isLocale } from "@/i18n/routing";
import { loginPath, settingsPath } from "@/lib/auth/routes";
import { getCurrentProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type UpdateLocaleState = { error?: "unexpected" };

/**
 * Guarda el idioma en el perfil y vuelve a Ajustes en ese idioma. Al estar en el perfil, se aplica
 * también en los demás dispositivos: al iniciar sesión y al abrir la app.
 *
 * Usa la sesión del usuario: RLS solo le deja editar su perfil, y solo display_name y locale.
 */
export async function updateLocale(
  _prev: UpdateLocaleState,
  formData: FormData,
): Promise<UpdateLocaleState> {
  const profile = await getCurrentProfile();
  if (!profile) return redirectTo(loginPath);

  const locale = formData.get("locale");
  // Solo llega otro valor si alguien manipula el formulario: se queda donde está.
  if (!isLocale(locale)) return { error: "unexpected" };

  if (locale !== profile.locale) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ locale })
      .eq("id", profile.id);
    if (error) {
      console.error("No se ha podido guardar el idioma", {
        userId: profile.id,
        code: error.code,
      });
      return { error: "unexpected" };
    }
  }

  return redirectToLocale(locale, settingsPath);
}
