import "server-only";

import { redirectTo } from "@/i18n/redirect";
import { connection } from "next/server";
import { cache } from "react";

import { toLocale, type Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

import { homePathByRole, type UserRole } from "./roles";
import { loginPath } from "./routes";

export type CurrentProfile = {
  id: string;
  role: UserRole;
  displayName: string;
  /** Email de la cuenta: lo usan los gestores de contraseñas al cambiarla. */
  email: string;
  /** Idioma guardado en el perfil: el que eligió en Ajustes o con el que activó su cuenta. */
  locale: Locale;
};

/**
 * Perfil del usuario con sesión, o null si no hay sesión, se ha cerrado o no tiene perfil.
 * El rol se lee de la base de datos, no del token. Con cache, se consulta una sola vez por
 * renderizado.
 *
 * getClaims valida la firma del token, pero sin preguntar al servidor: un token de una sesión
 * cerrada desde otro dispositivo ("cerrar sesión en todos los dispositivos") sigue siendo válido
 * hasta que caduca (1 h). Por eso también se llama a getUser, que pregunta al servidor de Auth si
 * la sesión sigue viva. Va en paralelo con la consulta del perfil para no sumar latencia. La
 * base de datos tampoco da datos a ese token: RLS exige que la sesión siga abierta (ADR-005).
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

    const [{ data: auth }, { data: profile }] = await Promise.all([
      supabase.auth.getUser(),
      supabase
        .from("profiles")
        .select("id, role, display_name, locale")
        .eq("id", userId)
        .maybeSingle(),
    ]);
    if (auth.user?.id !== userId || !profile) return null;

    return {
      id: profile.id,
      role: profile.role,
      displayName: profile.display_name,
      email: auth.user.email ?? "",
      locale: toLocale(profile.locale),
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
  if (!profile) return redirectTo(loginPath);
  if (profile.role !== role) return redirectTo(homePathByRole[profile.role]);
  return profile;
}
