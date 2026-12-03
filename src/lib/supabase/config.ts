import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * Configuración común de los clientes de Supabase.
 *
 * La sesión vive solo en cookies httpOnly: el JavaScript del navegador no puede leer los tokens
 * (protege frente a XSS). Por eso no hay cliente de navegador: todo el acceso a Supabase pasa por
 * Server Components, Server Actions y el proxy.
 */
export const supabaseCookieOptions: CookieOptionsWithName = {
  httpOnly: true,
  // En local se sirve por http; en Netlify (previews y producción), por https.
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  // maxAge lo pone @supabase/ssr: 400 días, el máximo que aceptan los navegadores. El proxy
  // renueva la sesión en cada visita, así que dura mientras se use la app de vez en cuando.
};

export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copia .env.example a .env.local y rellénalo.",
    );
  }

  return { url, publishableKey };
}
