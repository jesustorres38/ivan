import "server-only";

// Único sitio con permiso para este createClient: sin cookies ni sesión de usuario.
// eslint-disable-next-line no-restricted-imports
import { createClient } from "@supabase/supabase-js";

import { getSupabaseEnv } from "./config";
import type { Database } from "./database.types";

/**
 * Cliente de administración: usa la clave secreta y **se salta RLS**. Solo para lo que no puede
 * hacer el usuario con su sesión: crear cuentas, cambiar contraseñas y comprobar o gastar un
 * enlace de acceso que abre alguien sin sesión. Comprueba siempre los permisos antes de usarlo.
 */
export function createAdminClient() {
  const { url } = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "Falta SUPABASE_SECRET_KEY. Copia .env.example a .env.local y rellénalo.",
    );
  }

  return createClient<Database>(url, secretKey, {
    // Sin sesión propia: cada llamada va con la clave secreta, nada se guarda ni se renueva.
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
