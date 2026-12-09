import { redirectTo, redirectToLocale } from "@/i18n/redirect";
import { homePathByRole } from "@/lib/auth/roles";
import { loginPath } from "@/lib/auth/routes";
import { getCurrentProfile } from "@/lib/auth/session";

// Depende de la sesión: siempre se resuelve en el servidor al recibir la petición.
export const instant = false;

/**
 * La raíz lleva a la pantalla de inicio de cada rol, en el idioma guardado en su perfil (así, el
 * que se elige en Ajustes se aplica también en los demás dispositivos al abrir la app), o al login
 * si no hay sesión.
 */
export default async function RootPage() {
  const profile = await getCurrentProfile();
  if (!profile) return redirectTo(loginPath);
  return redirectToLocale(profile.locale, homePathByRole[profile.role]);
}
