import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  accessLinkState,
  type AccessLinkState,
} from "@/lib/access-links/token";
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

/** La última invitación del cliente, con su estado y sus fechas. */
export type LatestInvite = {
  id: string;
  state: AccessLinkState;
  expiresAt: string;
  usedAt: string | null;
};

export type ClientAccessDetail = {
  name: string;
  email: string | null;
  status: Enums["client_status"];
  access: ClientAccess;
  /** Su última invitación (de cualquier estado); null si nunca se le ha invitado. */
  invite: LatestInvite | null;
  /** Cuándo caduca su enlace de recuperación sin usar; null si no tiene ninguno que valga. */
  recoveryExpiresAt: string | null;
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
      "name, email, status, user_id, invites:invitations(id, status, expires_at, used_at), recoveries:invitations(status, expires_at)",
    )
    .eq("id", clientId)
    .eq("trainer_id", trainerId)
    .eq("invites.type", "invite")
    // La última: al generar otra, la anterior se revoca, así que es la única que puede valer
    .order("created_at", { referencedTable: "invites", ascending: false })
    .limit(1, { referencedTable: "invites" })
    // Solo puede haber una pendiente (índice único); si ha caducado, no cuenta
    .eq("recoveries.type", "recovery")
    .eq("recoveries.status", "pending")
    .gt("recoveries.expires_at", now.toISOString())
    .limit(1, { referencedTable: "recoveries" })
    .maybeSingle();
  if (error)
    throw new Error("No se ha podido leer el cliente", { cause: error });
  if (!data) return null;

  const latest = data.invites[0];
  const invite = latest
    ? {
        id: latest.id,
        state: accessLinkState(latest, now),
        expiresAt: latest.expires_at,
        usedAt: latest.used_at,
      }
    : null;
  return {
    name: data.name,
    email: data.email,
    status: data.status,
    access: clientAccess(
      data.user_id,
      latest?.status === "pending" ? latest : undefined,
      now,
    ),
    invite,
    recoveryExpiresAt: data.recoveries[0]?.expires_at ?? null,
  };
}
