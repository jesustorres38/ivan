"use server";

import { getLocale } from "next-intl/server";

import { redirectTo } from "@/i18n/redirect";
import { toLocale, type Locale } from "@/i18n/routing";

import {
  consumeAccessLink,
  releaseAccessLink,
  type AccessLinkLookup,
} from "@/lib/access-links/service";
import { loginPath } from "@/lib/auth/routes";
import { newPasswordSchema, type NewPasswordError } from "@/lib/auth/schema";
import { createClientAccount } from "@/lib/clients/account";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type LinkProblem = Exclude<AccessLinkLookup["state"], "valid">;

export type SetPasswordState = {
  /** Error del formulario: se puede corregir y volver a enviar. */
  error?: NewPasswordError | "emailTaken" | "unexpected";
  /** El enlace ha dejado de valer mientras la página estaba abierta. */
  linkProblem?: LinkProblem;
};

/**
 * Crea la contraseña de la cuenta del enlace e inicia sesión: alta de entrenador, alta de cliente
 * (crea su cuenta y la vincula a su ficha) y recuperación. Se llama con el token ya enlazado:
 * `setPassword.bind(null, token)`.
 */
export async function setPassword(
  token: string,
  _prev: SetPasswordState,
  formData: FormData,
): Promise<SetPasswordState> {
  const parsed = newPasswordSchema.safeParse({
    password: formData.get("password") ?? "",
    confirmPassword: formData.get("confirmPassword") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message as NewPasswordError };
  }
  const { password } = parsed.data;

  // Se gasta antes de cambiar nada: si dos peticiones llegan a la vez, solo una sigue.
  const admin = createAdminClient();
  const result = await consumeAccessLink(admin, token);
  if (result.state !== "valid") return { linkProblem: result.state };
  const { link } = result;
  // El idioma en que se activa la cuenta pasa a ser el de su perfil: quien entra por primera vez
  // con el navegador en inglés sigue en inglés en todos sus dispositivos.
  const locale = toLocale(await getLocale());

  // La invitación de un cliente sin cuenta la crea y la vincula a su ficha (F4-03)
  if (!link.userId) {
    const account = await createClientAccount(admin, link, password, locale);
    if (!account.ok) {
      // El enlace vuelve a valer: si el entrenador corrige el problema, se puede reintentar.
      await releaseAccessLink(admin, link.id);
      return account.error === "invalid"
        ? { linkProblem: "invalid" }
        : { error: account.error };
    }
    await signIn(account.email, password);
    return redirectTo("/");
  }

  const { data, error } = await admin.auth.admin.updateUserById(link.userId, {
    password,
  });
  if (error || !data.user.email) {
    // El enlace vuelve a valer: no es culpa de la persona y puede reintentarlo.
    await releaseAccessLink(admin, link.id);
    console.error("No se ha podido cambiar la contraseña", {
      linkId: link.id,
      status: error?.status,
      code: error?.code,
    });
    return { error: "unexpected" };
  }

  // Alta de entrenador: su perfil se creó con el idioma por defecto. En una recuperación no se
  // toca: ya tiene el que eligió.
  if (link.type === "invite") await saveLocale(admin, link.userId, locale);

  const supabase = await signIn(data.user.email, password);

  // Cierra las demás sesiones: tras recuperar la contraseña, nadie más sigue dentro.
  const { error: signOutError } = await supabase.auth.signOut({
    scope: "others",
  });
  if (signOutError) {
    console.error("No se han podido cerrar las demás sesiones", {
      userId: link.userId,
      status: signOutError.status,
      code: signOutError.code,
    });
  }

  // La raíz lleva a la pantalla de inicio de cada rol.
  return redirectTo("/");
}

/**
 * Guarda el idioma en el perfil. Si falla, no se corta el alta: la cuenta sigue en español y se
 * puede cambiar desde Ajustes.
 */
async function saveLocale(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  locale: Locale,
) {
  const { error } = await admin
    .from("profiles")
    .update({ locale })
    .eq("id", userId);
  if (error) {
    console.error("No se ha podido guardar el idioma del perfil", {
      userId,
      code: error.code,
    });
  }
}

/**
 * Inicia sesión con la contraseña que se acaba de guardar. Si falla, basta con entrar desde el
 * login: la cuenta ya está lista.
 */
async function signIn(email: string, password: string) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return redirectTo(loginPath);
  return supabase;
}
