/** Pantalla a la que se manda a quien no tiene sesión. */
export const loginPath = "/login";

/** Ajustes del entrenador y del cliente: idioma y seguridad. */
export const settingsPath = "/settings";

/** Cambiar contraseña, desde Ajustes (pide la actual). */
export const changePasswordPath = "/settings/password";

/** Parámetro de Ajustes que muestra "Contraseña cambiada". */
export const passwordChangedParam = "passwordChanged";

/** Página de un enlace de acceso (crear contraseña). La abre alguien que aún no tiene sesión. */
export const accessLinkBasePath = "/access";

export function accessLinkPath(token: string) {
  return `${accessLinkBasePath}/${token}`;
}

/** Política de privacidad y aviso legal: públicas, se enlazan desde el login (F6-05, #83). */
export const privacyPath = "/privacy";
export const legalNoticePath = "/legal";

/**
 * Rutas que se pueden abrir sin sesión. Todas las demás la exigen: una ruta nueva queda protegida
 * por defecto y hay que añadirla aquí a propósito para hacerla pública (p. ej. los enlaces de
 * invitación y de recuperación de contraseña).
 *
 * La raíz es pública porque ella misma decide adónde ir: al inicio del rol o al login.
 */
const publicPaths = [
  "/",
  loginPath,
  accessLinkBasePath,
  privacyPath,
  legalNoticePath,
];

export function isPublicPath(pathname: string) {
  return publicPaths.some(
    (path) =>
      pathname === path || (path !== "/" && pathname.startsWith(`${path}/`)),
  );
}
