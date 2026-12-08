import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { localizePath, splitLocale, type Locale } from "@/i18n/routing";
import { isPublicPath, loginPath } from "@/lib/auth/routes";

import { getSupabaseEnv, supabaseCookieOptions } from "./config";
import type { Database } from "./database.types";

/**
 * Renueva la sesión de Supabase en cada petición y escribe los tokens nuevos en cookies httpOnly.
 *
 * Mientras el usuario abra la app de vez en cuando, el token de refresco se va renovando y no hay
 * que volver a iniciar sesión. Además, manda al login (en el idioma de la URL, `locale`) a quien abre
 * una ruta protegida sin sesión.
 */
export async function updateSession(request: NextRequest, locale: Locale) {
  const { url, publishableKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookieOptions: supabaseCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // Las cookies nuevas van en la petición (para que las lean los Server Components de esta
        // misma petición) y en la respuesta (para que las guarde el navegador).
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Cabeceras que impiden que un CDN guarde en caché una respuesta con tokens.
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // No pongas código entre createServerClient y getClaims: getClaims valida el token y, si ha
  // caducado, lo renueva y llama a setAll.
  const { data } = await supabase.auth.getClaims();
  const hasSession = Boolean(data?.claims.sub);

  // Comprobación rápida, solo con el token: sin sesión, al login. El rol se comprueba en el
  // layout de cada zona (requireRole), que sí consulta la base de datos.
  const { path } = splitLocale(request.nextUrl.pathname);
  if (!hasSession && !isPublicPath(path)) {
    const redirect = NextResponse.redirect(
      new URL(localizePath(locale, loginPath), request.url),
    );
    // Conserva lo que haya escrito setAll (p. ej. el borrado de una sesión caducada).
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    const cacheControl = response.headers.get("cache-control");
    if (cacheControl) redirect.headers.set("cache-control", cacheControl);
    return redirect;
  }

  return response;
}
