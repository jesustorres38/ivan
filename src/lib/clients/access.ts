import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { accessLinkState } from "@/lib/access-links/token";
import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;
type Enums = Database["public"]["Enums"];

/**
 * Acceso del cliente a su área:
 * - `active`: ya tiene cuenta.
 * - `pending`: tiene una invitación sin usar y sin caducar.
 * - `expired`: su invitación caducó sin usarse.
 * - `none`: nunca se le ha invitado (o se revocó la invitación).
 */
export type ClientAccess = "active" | "pending" | "expired" | "none";

/** Columnas de la última invitación pendiente que hacen falta para saber el acceso. */
export const latestInviteColumns = "status, expires_at";

/**
 * El acceso a partir de su cuenta y de su última invitación pendiente (status = pending, la más
 * reciente): pendiente si no ha caducado; si ha caducado, "expired".
 */
export function clientAccess(
  userId: string | null,
  latestPendingInvite:
    { status: Enums["invitation_status"]; expires_at: string } | undefined,
  now: Date,
): ClientAccess {
  if (userId) return "active";
  if (!latestPendingInvite) return "none";
  return accessLinkState(latestPendingInvite, now) === "pending"
    ? "pending"
    : "expired";
}

export type ClientAccessDetail = {
  name: string;
  email: string | null;
  status: Enums["client_status"];
  access: ClientAccess;
  /** Cuándo caduca la invitación pendiente (o caducada); null si no hay. */
  inviteExpiresAt: string | null;
};

/**
 * Lo que necesita la pantalla "Acceso a la app" de un cliente del entrenador. null si no existe o
 * es de otro entrenador.
 */
export async function getClientAccess(
  supabase: Db,
  trainerId: string,
  clientId: string,
  now = new Date(),
): Promise<ClientAccessDetail | null> {
  const { data, error } = await supabase
    .from("clients")
    .select(
      `name, email, status, user_id, invites:invitations(${latestInviteColumns})`,
    )
    .eq("id", clientId)
    .eq("trainer_id", trainerId)
    .eq("invites.type", "invite")
    .eq("invites.status", "pending")
    .order("created_at", { referencedTable: "invites", ascending: false })
    .limit(1, { referencedTable: "invites" })
    .maybeSingle();
  if (error)
    throw new Error("No se ha podido leer el cliente", { cause: error });
  if (!data) return null;

  const invite = data.invites[0];
  const access = clientAccess(data.user_id, invite, now);
  return {
    name: data.name,
    email: data.email,
    status: data.status,
    access,
    inviteExpiresAt:
      access === "pending" || access === "expired" ? invite.expires_at : null,
  };
}
