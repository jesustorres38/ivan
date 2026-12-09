import { locale as rootLocale } from "next/root-params";
import { getRequestConfig } from "next-intl/server";

import { appTimeZone } from "@/lib/clients/last-session";

import { formats } from "./formats";
import { toLocale } from "./routing";

/**
 * Idioma de la petición: el del segmento [locale] de la URL.
 *
 * En las Server Actions no se puede leer el segmento (next/root-params no funciona en ellas); allí
 * se usa el que el proxy pone en una cabecera de la petición (requestLocale), que sale de la misma
 * URL. Un idioma explícito (getTranslations({ locale })) tiene prioridad.
 */
export default getRequestConfig(async (params) => {
  // params.requestLocale es un getter que lee las cabeceras: solo se toca si hace falta, para no
  // convertir en dinámica una página que podría prerenderizarse.
  const resolved = toLocale(
    params.locale ?? (await readRouteLocale(() => params.requestLocale)),
  );

  return {
    locale: resolved,
    messages: (await import(`../../messages/${resolved}.json`)).default,
    formats,
    // Por defecto, las fechas se muestran en la hora del gimnasio, no en la del servidor (UTC).
    timeZone: appTimeZone,
  };
});

async function readRouteLocale(
  fromHeader: () => Promise<string | undefined>,
): Promise<string | undefined> {
  try {
    return await rootLocale();
  } catch {
    // Server Action: next/root-params lanza un error.
    return fromHeader();
  }
}
