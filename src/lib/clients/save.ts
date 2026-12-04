import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import type { ClientData } from "./schema";

type Db = SupabaseClient<Database>;

export type SaveClientResult =
  | { ok: true; id: string }
  | { ok: false; error: "emailTaken" | "notFound" | "unexpected" };

/**
 * Crea un cliente del entrenador o edita uno suyo. Usa la sesión del entrenador: RLS impide
 * tocar clientes de otro, y el filtro por trainer_id lo deja claro. Un email repetido entre sus
 * clientes lo rechaza la base de datos (índice único), así que no hay carreras entre dos envíos.
 */
export async function saveClient(
  supabase: Db,
  trainerId: string,
  clientId: string | null,
  data: ClientData,
): Promise<SaveClientResult> {
  const { data: row, error } = clientId
    ? await supabase
        .from("clients")
        .update(data)
        .eq("id", clientId)
        .eq("trainer_id", trainerId)
        .select("id")
        .maybeSingle()
    : await supabase
        .from("clients")
        .insert({ ...data, trainer_id: trainerId })
        .select("id")
        .single();

  if (error) {
    if (error.code === "23505") return { ok: false, error: "emailTaken" };
    console.error("No se ha podido guardar el cliente", {
      clientId,
      code: error.code,
    });
    return { ok: false, error: "unexpected" };
  }
  // Al editar: no existe o no es suyo (RLS lo oculta)
  if (!row) return { ok: false, error: "notFound" };
  return { ok: true, id: row.id };
}

/** Datos de un cliente para editarlo, o null si no existe o no es del entrenador. */
export async function getClientForEdit(
  supabase: Db,
  trainerId: string,
  clientId: string,
) {
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, email, level, goal")
    .eq("id", clientId)
    .eq("trainer_id", trainerId)
    .maybeSingle();
  if (error)
    throw new Error("No se ha podido leer el cliente", { cause: error });
  return data;
}
