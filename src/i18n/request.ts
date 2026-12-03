import { getRequestConfig } from "next-intl/server";

// Idioma fijo por ahora. Las rutas /es y /en y la detección del idioma del navegador llegan con
// F5-01 (#67); los textos ya están en messages/es.json y messages/en.json.
export const defaultLocale = "es";

export default getRequestConfig(async () => {
  const locale = defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
