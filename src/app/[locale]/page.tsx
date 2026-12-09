import { redirectTo } from "@/i18n/redirect";
import { homePathByRole } from "@/lib/auth/roles";
import { loginPath } from "@/lib/auth/routes";
import { getCurrentProfile } from "@/lib/auth/session";

// Depende de la sesión: siempre se resuelve en el servidor al recibir la petición.
export const instant = false;

/** La raíz lleva a la pantalla de inicio de cada rol, o al login si no hay sesión. */
export default async function RootPage() {
  const profile = await getCurrentProfile();
  return redirectTo(profile ? homePathByRole[profile.role] : loginPath);
}
