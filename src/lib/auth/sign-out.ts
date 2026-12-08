"use server";

import { redirectTo } from "@/i18n/redirect";

import { createClient } from "@/lib/supabase/server";

import { loginPath } from "./routes";

export type SignOutEverywhereState = { error?: "unexpected" };

/**
 * Cierra la sesión en este dispositivo. Supabase borra las cookies antes de llamar al servidor,
 * así que, aunque falle la red, el dispositivo queda sin sesión y se puede ir al login.
 */
export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    console.error("Error al cerrar sesión", {
      status: error.status,
      code: error.code,
    });
  }
  return redirectTo(loginPath);
}

/**
 * Cierra todas las sesiones del usuario (p. ej. si ha perdido el móvil). Revoca los tokens de
 * refresco en el servidor; los otros dispositivos dejan de entrar en cuanto cargan una pantalla,
 * porque getCurrentProfile pregunta al servidor si la sesión sigue viva.
 *
 * Si falla, no se ha revocado nada: se avisa en vez de llevar al login como si hubiera funcionado.
 */
export async function signOutEverywhere(): Promise<SignOutEverywhereState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) {
    console.error("Error al cerrar sesión en todos los dispositivos", {
      status: error.status,
      code: error.code,
    });
    return { error: "unexpected" };
  }
  return redirectTo(loginPath);
}
