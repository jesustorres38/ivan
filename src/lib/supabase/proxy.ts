import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv, supabaseCookieOptions } from "./config";
import type { Database } from "./database.types";

/**
 * Renueva la sesión de Supabase en cada petición y escribe los tokens nuevos en cookies httpOnly.
 *
 * Mientras el usuario abra la app de vez en cuando, el token de refresco se va renovando y no hay
 * que volver a iniciar sesión. La protección de rutas por rol llega con F2-09 (#36).
 */
export async function updateSession(request: NextRequest) {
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
  await supabase.auth.getClaims();

  return response;
}
