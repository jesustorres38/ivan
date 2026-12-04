/** Pantalla a la que se manda a quien no tiene sesión. */
export const loginPath = "/login";

/**
 * Rutas que se pueden abrir sin sesión. Todas las demás la exigen: una ruta nueva queda protegida
 * por defecto y hay que añadirla aquí a propósito para hacerla pública (p. ej. los enlaces de
 * invitación y de recuperación de contraseña).
 *
 * La raíz es pública porque ella misma decide adónde ir: al inicio del rol o al login.
 */
const publicPaths = ["/", loginPath];

export function isPublicPath(pathname: string) {
  return publicPaths.some(
    (path) =>
      pathname === path || (path !== "/" && pathname.startsWith(`${path}/`)),
  );
}
