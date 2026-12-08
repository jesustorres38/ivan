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
 * Registra una sesión de un cliente del entrenador, con su nota si la lleva. La clave foránea
 * (client_id, trainer_id) rechaza un cliente que no existe o es de otro entrenador, y RLS exige
 * que trainer_id sea él. Si la nota no se puede guardar, se deshace la sesión: o todo o nada.
 */
export async function createSession(
  supabase: Db,
  trainerId: string,
  clientId: string,
  { note, ...session }: SessionData,
): Promise<CreateSessionResult> {
  const { data: row, error } = await supabase
    .from("training_sessions")
    .insert({ ...session, client_id: clientId, trainer_id: trainerId })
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

  if (note !== null) {
    const { error: noteError } = await supabase.from("notes").insert({
      client_id: clientId,
      trainer_id: trainerId,
      session_id: row.id,
      body: note,
    });
    if (noteError) {
      console.error("No se ha podido guardar la nota de la sesión", {
        sessionId: row.id,
        code: noteError.code,
      });
      await deleteSession(supabase, trainerId, clientId, row.id);
      return { ok: false, error: "unexpected" };
    }
  }
  return { ok: true, id: row.id };
}

export type SessionDetail = {
  id: string;
  clientName: string;
  clientStatus: Enums["client_status"];
  date: string;
  durationMin: number;
  type: Enums["session_type"];
  intensity: number | null;
  objective: string | null;
  toImprove: string | null;
  wentWell: string | null;
  /** Notas de esta sesión, la más antigua primero. */
  notes: { id: string; body: string }[];
};

/** Columnas de una sesión para su detalle, con su cliente y sus notas. */
export const sessionDetailColumns =
  "id, date, duration_min, type, intensity, objective, to_improve, went_well, client:clients!inner(name, status), notes(id, body)";

type Tables = Database["public"]["Tables"];

/** Convierte la fila de `sessionDetailColumns` en el detalle que muestran las pantallas. */
export function toSessionDetail(
  row: Pick<
    Tables["training_sessions"]["Row"],
    | "id"
    | "date"
    | "duration_min"
    | "type"
    | "intensity"
    | "objective"
    | "to_improve"
    | "went_well"
  > & {
    client: Pick<Tables["clients"]["Row"], "name" | "status">;
    notes: { id: string; body: string }[];
  },
): SessionDetail {
  return {
    id: row.id,
    clientName: row.client.name,
    clientStatus: row.client.status,
    date: row.date,
    durationMin: row.duration_min,
    type: row.type,
    intensity: row.intensity,
    objective: row.objective,
    toImprove: row.to_improve,
    wentWell: row.went_well,
    notes: row.notes,
  };
}

/**
 * Una sesión de un cliente del entrenador, con el nombre del cliente y sus notas. null si no
 * existe, es de otro cliente o de otro entrenador.
 */
export async function getSessionDetail(
  supabase: Db,
  trainerId: string,
  clientId: string,
  sessionId: string,
): Promise<SessionDetail | null> {
  const { data, error } = await supabase
    .from("training_sessions")
    .select(sessionDetailColumns)
    .eq("id", sessionId)
    .eq("client_id", clientId)
    .eq("trainer_id", trainerId)
    .order("created_at", { referencedTable: "notes", ascending: true })
    .maybeSingle();
  if (error)
    throw new Error("No se ha podido leer la sesión", { cause: error });
  return data ? toSessionDetail(data) : null;
}

/**
 * Una sesión del cliente con sesión, en solo lectura, con sus notas. null si no existe o no es
 * suya: RLS solo le deja leer las suyas, y el filtro por su cuenta lo deja claro.
 */
export async function getClientSessionDetail(
  supabase: Db,
  userId: string,
  sessionId: string,
): Promise<SessionDetail | null> {
  const { data, error } = await supabase
    .from("training_sessions")
    .select(sessionDetailColumns)
    .eq("id", sessionId)
    // Filtra por la ficha (inner join): solo las sesiones de su cuenta
    .eq("client.user_id", userId)
    .order("created_at", { referencedTable: "notes", ascending: true })
    .maybeSingle();
  if (error)
    throw new Error("No se ha podido leer la sesión", { cause: error });
  return data ? toSessionDetail(data) : null;
}

export type ChangeSessionResult =
  { ok: true } | { ok: false; error: "notFound" | "unexpected" };

/**
 * Cambia una sesión y su nota. Si no hay fila que cambiar (ya no existe o no es suya),
 * "notFound": RLS no da error, simplemente no la ve.
 */
export async function updateSession(
  supabase: Db,
  trainerId: string,
  clientId: string,
  sessionId: string,
  { note, ...session }: SessionData,
): Promise<ChangeSessionResult> {
  const { data: row, error } = await supabase
    .from("training_sessions")
    .update(session)
    .eq("id", sessionId)
    .eq("client_id", clientId)
    .eq("trainer_id", trainerId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("No se ha podido cambiar la sesión", {
      sessionId,
      code: error.code,
    });
    return { ok: false, error: "unexpected" };
  }
  if (!row) return { ok: false, error: "notFound" };

  const noteResult = await saveSessionNote(
    supabase,
    trainerId,
    clientId,
    sessionId,
    note,
  );
  return noteResult ? { ok: true } : { ok: false, error: "unexpected" };
}

/**
 * Deja la nota de la sesión como dice el formulario, que muestra la primera: sin texto se borran
 * sus notas; con texto, se cambia la primera o, si no tiene, se crea. Devuelve si ha ido bien.
 */
async function saveSessionNote(
  supabase: Db,
  trainerId: string,
  clientId: string,
  sessionId: string,
  note: string | null,
): Promise<boolean> {
  let error: { code: string } | null;
  if (note === null) {
    ({ error } = await supabase
      .from("notes")
      .delete()
      .eq("session_id", sessionId)
      .eq("trainer_id", trainerId));
  } else {
    const first = await supabase
      .from("notes")
      .select("id")
      .eq("session_id", sessionId)
      .eq("trainer_id", trainerId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    ({ error } = first.error
      ? first
      : first.data
        ? await supabase
            .from("notes")
            .update({ body: note })
            .eq("id", first.data.id)
        : await supabase.from("notes").insert({
            client_id: clientId,
            trainer_id: trainerId,
            session_id: sessionId,
            body: note,
          }));
  }

  if (error) {
    console.error("No se ha podido guardar la nota de la sesión", {
      sessionId,
      code: error.code,
    });
    return false;
  }
  return true;
}

/**
 * Borra una sesión. Sus notas se borran con ella (on delete cascade en notes.session_id).
 */
export async function deleteSession(
  supabase: Db,
  trainerId: string,
  clientId: string,
  sessionId: string,
): Promise<ChangeSessionResult> {
  const { data: row, error } = await supabase
    .from("training_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("client_id", clientId)
    .eq("trainer_id", trainerId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("No se ha podido borrar la sesión", {
      sessionId,
      code: error.code,
    });
    return { ok: false, error: "unexpected" };
  }
  return row ? { ok: true } : { ok: false, error: "notFound" };
}
