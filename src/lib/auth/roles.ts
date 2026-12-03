import type { Database } from "@/lib/supabase/database.types";

export type UserRole = Database["public"]["Enums"]["user_role"];

/** Pantalla de inicio de cada rol, a la que se llega después de iniciar sesión. */
export const homePathByRole = {
  admin: "/admin",
  trainer: "/clients",
  client: "/home",
} as const satisfies Record<UserRole, string>;
