import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import type { SessionData } from "./schema";

type Db = SupabaseClient<Database>;
type Enums = Database["public"]["Enums"];

export type NewSessionContext = {
  name: string;
  status: Enums["client_status"];
  /** Duración de su última sesión, o null si aún no tiene ninguna. */
  lastDurationMin: number | null;
  /** Id de la última sesión registrada (por creación), o null. Caduca el borrador local al guardar. */
  newestSessionId: string | null;
};

/**
 * Lo que necesita el formulario de nueva sesión: el cliente, la duración de su última sesión y
 * la última que se registró, en una sola consulta. null si no existe o es de otro entrenador.
 */
export async function getNewSessionContext(
  supabase: Db,
  trainerId: string,
  clientId: string,
): Promise<NewSessionContext | null> {
  const { data, error } = await supabase
    .from("clients")
    .select(
      "name, status, last:training_sessions(duration_min), newest:training_sessions(id)",
    )
    .eq("id", clientId)
    .eq("trainer_id", trainerId)
    // La última por fecha da la duración; la última creada, si se ha guardado algo desde el borrador
    .order("date", { referencedTable: "last", ascending: false })
    .order("created_at", { referencedTable: "last", ascending: false })
    .limit(1, { referencedTable: "last" })
    .order("created_at", { referencedTable: "newest", ascending: false })
    .order("id", { referencedTable: "newest", ascending: false })
    .limit(1, { referencedTable: "newest" })
    .maybeSingle();
  if (error)
    throw new Error("No se ha podido leer el cliente", { cause: error });
  if (!data) return null;

  return {
    name: data.name,
    status: data.status,
    lastDurationMin: data.last[0]?.duration_min ?? null,
    newestSessionId: data.newest[0]?.id ?? null,
  };
}

export type CreateSessionResult =
  { ok: true; id: string } | { ok: false; error: "notFound" | "unexpected" };

/**
 * Registra una sesión de un cliente del entrenador. La clave foránea (client_id, trainer_id)
 * rechaza un cliente que no existe o es de otro entrenador, y RLS exige que trainer_id sea él.
 */
export async function createSession(
  supabase: Db,
  trainerId: string,
  clientId: string,
  data: SessionData,
): Promise<CreateSessionResult> {
  const { data: row, error } = await supabase
    .from("training_sessions")
    .insert({ ...data, client_id: clientId, trainer_id: trainerId })
    .select("id")
    .single();

  if (error) {
    // 23503: clave foránea (el cliente no es suyo o ya no existe)
    if (error.code === "23503") return { ok: false, error: "notFound" };
    console.error("No se ha podido guardar la sesión", {
      clientId,
      code: error.code,
    });
    return { ok: false, error: "unexpected" };
  }
  return { ok: true, id: row.id };
}
