// Es el único sitio que debe usar el redirect de Next.js directamente.
// eslint-disable-next-line no-restricted-imports
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { localizePath, toLocale, type Locale } from "./routing";

/**
 * redirect() de Next.js a una ruta de la app (sin idioma, p. ej. "/login"), en el idioma actual.
 * Sirve en Server Components y en Server Actions.
 */
export async function redirectTo(path: string): Promise<never> {
  redirect(localizePath(toLocale(await getLocale()), path));
}

/**
 * Como redirectTo, pero en un idioma concreto: el que el usuario tiene guardado en su perfil
 * (al iniciar sesión, al abrir la app o al cambiarlo en Ajustes).
 */
export function redirectToLocale(locale: Locale, path: string): never {
  redirect(localizePath(locale, path));
}
