"use server";

import { redirectTo } from "@/i18n/redirect";
import {
  loginPath,
  passwordChangedParam,
  settingsPath,
} from "@/lib/auth/routes";
import {
  changePasswordSchema,
  type ChangePasswordError,
} from "@/lib/auth/schema";
import { getCurrentProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type ChangePasswordState = {
  error?:
    | ChangePasswordError
    | "wrongCurrent"
    | "samePassword"
    | "rateLimited"
    | "unexpected";
};

/**
 * Cambia la contraseña del usuario con sesión. La actual la comprueba Supabase Auth
 * (`require_current_password`, ver docs/desarrollo.md, "Configuración de Supabase Auth"): si es incorrecta,
 * no cambia nada. Si va bien, cierra las demás sesiones, como al recuperar la contraseña, y
 * vuelve a Ajustes con un aviso.
 */
export async function changePassword(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const profile = await getCurrentProfile();
  if (!profile) return redirectTo(loginPath);

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword") ?? "",
    password: formData.get("password") ?? "",
    confirmPassword: formData.get("confirmPassword") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message as ChangePasswordError };
  }
  const { currentPassword, password } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password,
    current_password: currentPassword,
  });
  if (error) {
    switch (error.code) {
      case "current_password_invalid":
      case "current_password_required":
        return { error: "wrongCurrent" };
      case "same_password":
        return { error: "samePassword" };
      case "weak_password":
        return { error: "tooShort" };
    }
    if (error.status === 429 || error.code === "over_request_rate_limit") {
      return { error: "rateLimited" };
    }
    console.error("No se ha podido cambiar la contraseña", {
      userId: profile.id,
      status: error.status,
      code: error.code,
    });
    return { error: "unexpected" };
  }

  // La contraseña ya está cambiada: si esto falla, se avisa en el log pero no se deshace nada.
  const { error: signOutError } = await supabase.auth.signOut({
    scope: "others",
  });
  if (signOutError) {
    console.error("No se han podido cerrar las demás sesiones", {
      userId: profile.id,
      status: signOutError.status,
      code: signOutError.code,
    });
  }

  return redirectTo(`${settingsPath}?${passwordChangedParam}=1`);
}
