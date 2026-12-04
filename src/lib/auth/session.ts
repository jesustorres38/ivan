import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

import { homePathByRole, type UserRole } from "./roles";
import { loginPath } from "./routes";

export type CurrentProfile = {
  id: string;
  role: UserRole;
  displayName: string;
};

/**
 * Perfil del usuario con sesión, o null si no hay sesión o no tiene perfil.
 * getClaims valida la firma del token, así que el id es de fiar. El rol se lee de la base de
 * datos, no del token. Con cache, se consulta una sola vez por renderizado.
 */
export const getCurrentProfile = cache(
  async (): Promise<CurrentProfile | null> => {
    // Supabase mira la hora para saber si el token ha caducado (Date.now): esto solo puede
    // resolverse al recibir la petición, nunca al prerenderizar la ruta por adelantado.
    await connection();
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims.sub;
    if (!userId) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, display_name")
      .eq("id", userId)
      .maybeSingle();
    if (!profile) return null;

    return {
      id: profile.id,
      role: profile.role,
      displayName: profile.display_name,
    };
  },
);

/**
 * Exige un rol concreto. Sin sesión, lleva al login; con otro rol, a la pantalla de inicio de ese
 * rol (un cliente que abre una ruta de entrenador acaba en la suya). Es la comprobación segura:
 * el proxy solo mira si hay sesión.
 */
export async function requireRole(role: UserRole): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect(loginPath);
  if (profile.role !== role) redirect(homePathByRole[profile.role]);
  return profile;
}
