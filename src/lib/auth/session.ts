import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { UserRole } from "./roles";

export type CurrentProfile = {
  id: string;
  role: UserRole;
  displayName: string;
};

/**
 * Perfil del usuario con sesión, o null si no hay sesión o no tiene perfil.
 * getClaims valida la firma del token, así que el id es de fiar.
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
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
}
