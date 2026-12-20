import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;

/**
 * Borrado de cuentas y de sus datos (RGPD, F6-05 #83). Usa el cliente de administración: las
 * cuentas de Auth solo se pueden borrar con la clave secreta.
 *
 * Qué borra la base de datos sola, por las claves foráneas:
 * - Al borrar un usuario de Auth se borra su perfil y, si es entrenador, sus clientes, sesiones,
 *   notas y enlaces de acceso.
 * - Al borrar un cliente se borran sus sesiones, notas y enlaces.
 *
 * Lo que no hace la cascada: las cuentas de los clientes. Cada una se borra aparte, y antes que su
 * ficha: si algo falla a medias, la ficha sigue ahí y se puede volver a intentar.
 */

export type DeleteAccountResult =
  { ok: true } | { ok: false; error: "notFound" | "unexpected" };

async function deleteAuthUser(admin: Db, userId: string) {
  const { error } = await admin.auth.admin.deleteUser(userId);
  // Ya borrada (otro intento a medias): no es un error
  if (error && error.status !== 404) {
    console.error("No se ha podido borrar la cuenta", {
      userId,
      status: error.status,
      code: error.code,
    });
    return false;
  }
  return true;
}

/** Borra a un entrenador con todos sus clientes (y sus cuentas), sesiones y notas. Solo el admin. */
export async function deleteTrainerAccount(
  admin: Db,
  trainerId: string,
): Promise<DeleteAccountResult> {
  const { data: profile, error } = await admin
    .from("profiles")
    .select("role")
    .eq("id", trainerId)
    .maybeSingle();
  if (error) return { ok: false, error: "unexpected" };
  // Nunca un admin ni un cliente por esta vía
  if (profile?.role !== "trainer") return { ok: false, error: "notFound" };

  const { data: clients, error: clientsError } = await admin
    .from("clients")
    .select("user_id")
    .eq("trainer_id", trainerId)
    .not("user_id", "is", null);
  if (clientsError) return { ok: false, error: "unexpected" };

  for (const { user_id } of clients) {
    if (user_id && !(await deleteAuthUser(admin, user_id))) {
      return { ok: false, error: "unexpected" };
    }
  }

  return (await deleteAuthUser(admin, trainerId))
    ? { ok: true }
    : { ok: false, error: "unexpected" };
}

/**
 * Borra a un cliente de un entrenador: su cuenta (si tiene), su ficha, sesiones, notas y enlaces.
 * El filtro por entrenador hace que uno de otro dé notFound.
 */
export async function deleteClientAccount(
  admin: Db,
  trainerId: string,
  clientId: string,
): Promise<DeleteAccountResult> {
  const { data: client, error } = await admin
    .from("clients")
    .select("id, user_id")
    .eq("id", clientId)
    .eq("trainer_id", trainerId)
    .maybeSingle();
  if (error) return { ok: false, error: "unexpected" };
  if (!client) return { ok: false, error: "notFound" };

  if (client.user_id && !(await deleteAuthUser(admin, client.user_id))) {
    return { ok: false, error: "unexpected" };
  }

  const { error: deleteError } = await admin
    .from("clients")
    .delete()
    .eq("id", clientId)
    .eq("trainer_id", trainerId);
  if (deleteError) {
    console.error("No se ha podido borrar la ficha del cliente", {
      clientId,
      code: deleteError.code,
    });
    return { ok: false, error: "unexpected" };
  }
  return { ok: true };
}
