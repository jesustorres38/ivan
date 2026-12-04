import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;
type Enums = Database["public"]["Enums"];

export type ClientSummary = {
  id: string;
  name: string;
  level: Enums["client_level"];
  status: Enums["client_status"];
  /** Fecha (YYYY-MM-DD) de la sesión más reciente, o null si aún no tiene ninguna. */
  lastSessionDate: string | null;
};

/**
 * Clientes del entrenador, activos y archivados, por nombre, con la fecha de su última sesión.
 * Usa el cliente con la sesión del entrenador: RLS solo deja ver los suyos. El filtro por
 * trainer_id es una segunda barrera y deja clara la intención.
 *
 * Una sola consulta: de cada cliente se trae solo su sesión más reciente.
 */
export async function listClients(
  supabase: Db,
  trainerId: string,
): Promise<ClientSummary[]> {
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, level, status, training_sessions(date)")
    .eq("trainer_id", trainerId)
    .order("name")
    .order("date", { referencedTable: "training_sessions", ascending: false })
    .limit(1, { referencedTable: "training_sessions" });
  if (error)
    throw new Error("No se han podido leer los clientes", { cause: error });

  return data.map((client) => ({
    id: client.id,
    name: client.name,
    level: client.level,
    status: client.status,
    lastSessionDate: client.training_sessions[0]?.date ?? null,
  }));
}
