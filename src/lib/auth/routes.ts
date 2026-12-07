/** Pantalla a la que se manda a quien no tiene sesión. */
export const loginPath = "/login";

/** Ajustes del entrenador y del cliente: provisional, solo con "Cerrar sesión", hasta F5-04 (#71). */
export const settingsPath = "/settings";

/** Página de un enlace de acceso (crear contraseña). La abre alguien que aún no tiene sesión. */
export const accessLinkBasePath = "/access";

export function accessLinkPath(token: string) {
  return `${accessLinkBasePath}/${token}`;
}

/**
 * Rutas que se pueden abrir sin sesión. Todas las demás la exigen: una ruta nueva queda protegida
 * por defecto y hay que añadirla aquí a propósito para hacerla pública (p. ej. los enlaces de
 * invitación y de recuperación de contraseña).
 *
 * La raíz es pública porque ella misma decide adónde ir: al inicio del rol o al login.
 */
const publicPaths = ["/", loginPath, accessLinkBasePath];

export function isPublicPath(pathname: string) {
  return publicPaths.some(
    (path) =>
      pathname === path || (path !== "/" && pathname.startsWith(`${path}/`)),
  );
}
