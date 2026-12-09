import { defineRouting } from "next-intl/routing";

/**
 * Idiomas de la app y cómo se reflejan en la URL: siempre con prefijo (/es/..., /en/...).
 *
 * Añadir un idioma = añadirlo aquí y crear su archivo en messages/. Quien entra sin prefijo (p. ej.
 * con un enlace de invitación) va al idioma que eligió la última vez (cookie NEXT_LOCALE) o, en la
 * primera visita, al de su navegador; si no es ninguno de estos, al español.
 */
export const routing = defineRouting({
  locales: ["es", "en"],
  defaultLocale: "es",
  localePrefix: "always",
  // La app es privada: no hace falta anunciar a los buscadores las versiones en otros idiomas.
  alternateLinks: false,
});

export type Locale = (typeof routing.locales)[number];

export const locales = routing.locales;
export const defaultLocale: Locale = routing.defaultLocale;

export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale);
}

/** El idioma si es uno de la app; si no, el español. */
export function toLocale(value: string | null | undefined): Locale {
  return isLocale(value) ? value : defaultLocale;
}

/** Ruta interna de la app (sin idioma, p. ej. "/clients") con el prefijo del idioma. */
export function localizePath(locale: Locale, path: string) {
  if (path === "/") return `/${locale}`;
  if (path.startsWith("/?") || path.startsWith("/#")) {
    return `/${locale}${path.slice(1)}`;
  }
  return `/${locale}${path}`;
}

/**
 * Separa el idioma de una ruta de la URL: "/en/clients" → { locale: "en", path: "/clients" }.
 * Si la ruta no empieza por un idioma de la app, locale es null y la ruta queda igual.
 */
export function splitLocale(pathname: string): {
  locale: Locale | null;
  path: string;
} {
  const [, first, ...rest] = pathname.split("/");
  if (!isLocale(first)) return { locale: null, path: pathname };
  return { locale: first, path: `/${rest.join("/")}` };
}
