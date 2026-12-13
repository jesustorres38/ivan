import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";

import { defaultLocale, routing, splitLocale } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/proxy";

/** Cabecera de next-intl con el idioma de la petición; la leen las Server Actions. */
const LOCALE_HEADER = "X-NEXT-INTL-LOCALE";

const handleI18nRouting = createMiddleware(routing);

/**
 * Primero el idioma y luego la sesión:
 *
 * 1. Una URL sin idioma (/, /login, el enlace de una invitación...) redirige a /es/... o /en/...
 *    según la cookie NEXT_LOCALE o, en la primera visita, el idioma del navegador.
 * 2. Con el idioma ya en la URL, se renueva la sesión de Supabase y, sin sesión, se manda al login
 *    en ese idioma.
 */
export async function proxy(request: NextRequest) {
  const intlResponse = handleI18nRouting(request);
  if (intlResponse.headers.has("location")) return intlResponse;

  const locale = splitLocale(request.nextUrl.pathname).locale ?? defaultLocale;
  // next-intl pasa el idioma a la app en una cabecera de la petición. Su respuesta se descarta
  // (la de Supabase reescribe la petición con las cookies renovadas), así que la ponemos aquí y
  // updateSession la reenvía con el resto de cabeceras. Se sobrescribe la que pudiera mandar el
  // navegador.
  request.headers.set(LOCALE_HEADER, locale);

  const response = await updateSession(request, locale);
  // La cookie NEXT_LOCALE recuerda el último idioma usado.
  for (const cookie of intlResponse.cookies.getAll()) {
    response.cookies.set(cookie);
  }
  return response;
}

export const config = {
  matcher: [
    // Todas las rutas menos los archivos estáticos, las imágenes, el manifest y el service worker
    // (/serwist/sw.js), que no necesitan sesión ni idioma.
    "/((?!_next/static|_next/image|serwist/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};
