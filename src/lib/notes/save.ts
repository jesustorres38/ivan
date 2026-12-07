import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import type { NoteData } from "./schema";

type Db = SupabaseClient<Database>;
type Enums = Database["public"]["Enums"];

/**
 * Notas generales de un cliente (las que no son de una sesión). Las de una sesión se crean,
 * cambian y borran con su sesión (lib/sessions/save): aquí no se tocan.
 */

export type NoteClient = { name: string; status: Enums["client_status"] };

/** El cliente para el que se escribe una nota. null si no existe o es de otro entrenador. */
export async function getNoteClient(
  supabase: Db,
  trainerId: string,
  clientId: string,
): Promise<NoteClient | null> {
  const { data, error } = await supabase
    .from("clients")
    .select("name, status")
    .eq("id", clientId)
    .eq("trainer_id", trainerId)
    .maybeSingle();
  if (error)
    throw new Error("No se ha podido leer el cliente", { cause: error });
  return data;
}

export type GeneralNote = {
  id: string;
  body: string;
  /** Cambia al guardarla: el formulario la usa como key (ver EditNotePage). */
  updatedAt: string;
  clientName: string;
};

/**
 * Una nota general de un cliente del entrenador. null si no existe, es de otro cliente o de otro
 * entrenador, o es la nota de una sesión.
 */
export async function getGeneralNote(
  supabase: Db,
  trainerId: string,
  clientId: string,
  noteId: string,
): Promise<GeneralNote | null> {
  const { data, error } = await supabase
    .from("notes")
    .select("id, body, updated_at, client:clients(name)")
    .eq("id", noteId)
    .eq("client_id", clientId)
    .eq("trainer_id", trainerId)
    .is("session_id", null)
    .maybeSingle();
  if (error) throw new Error("No se ha podido leer la nota", { cause: error });
  if (!data?.client) return null;
  return {
    id: data.id,
    body: data.body,
    updatedAt: data.updated_at,
    clientName: data.client.name,
  };
}

export type SaveNoteResult =
  { ok: true } | { ok: false; error: "notFound" | "unexpected" };

/**
 * Crea una nota general. La clave foránea (client_id, trainer_id) rechaza un cliente que no
 * existe o es de otro entrenador, y RLS exige que trainer_id sea él.
 */
export async function createNote(
  supabase: Db,
  trainerId: string,
  clientId: string,
  { body }: NoteData,
): Promise<SaveNoteResult> {
  const { error } = await supabase
    .from("notes")
    .insert({ client_id: clientId, trainer_id: trainerId, body });

  if (error) {
    // 23503: clave foránea (el cliente no es suyo o ya no existe)
    if (error.code === "23503") return { ok: false, error: "notFound" };
    console.error("No se ha podido guardar la nota", {
      clientId,
      code: error.code,
    });
    return { ok: false, error: "unexpected" };
  }
  return { ok: true };
}

/**
 * Cambia el texto de una nota general. Si no hay fila que cambiar (ya no existe, no es suya o es
 * de una sesión), "notFound": RLS no da error, simplemente no la ve.
 */
export async function updateNote(
  supabase: Db,
  trainerId: string,
  clientId: string,
  noteId: string,
  { body }: NoteData,
): Promise<SaveNoteResult> {
  const { data: row, error } = await supabase
    .from("notes")
    .update({ body })
    .eq("id", noteId)
    .eq("client_id", clientId)
    .eq("trainer_id", trainerId)
    .is("session_id", null)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("No se ha podido cambiar la nota", {
      noteId,
      code: error.code,
    });
    return { ok: false, error: "unexpected" };
  }
  return row ? { ok: true } : { ok: false, error: "notFound" };
}

/** Borra una nota general. Igual que al cambiarla, sin fila que borrar es "notFound". */
export async function deleteNote(
  supabase: Db,
  trainerId: string,
  clientId: string,
  noteId: string,
): Promise<SaveNoteResult> {
  const { data: row, error } = await supabase
    .from("notes")
    .delete()
    .eq("id", noteId)
    .eq("client_id", clientId)
    .eq("trainer_id", trainerId)
    .is("session_id", null)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("No se ha podido borrar la nota", {
      noteId,
      code: error.code,
    });
    return { ok: false, error: "unexpected" };
  }
  return row ? { ok: true } : { ok: false, error: "notFound" };
}
