import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  noteCardColumns,
  sessionCardColumns,
  SESSIONS_PAGE_SIZE,
  toClientNote,
  toClientSession,
  type ClientNote,
  type ClientSession,
} from "@/lib/clients/detail";
import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;

/** Notas que se ven al entrar; "Ver todas" muestra el resto. */
export const RECENT_NOTES = 3;

export type ClientHome = {
  clientId: string;
  /** Su nombre en la ficha del entrenador. */
  name: string;
  trainerName: string;
  /** Las más recientes primero (por fecha y, en el mismo día, la última registrada). */
  sessions: ClientSession[];
  sessionCount: number;
  /** Las más nuevas primero: las RECENT_NOTES últimas o, con `allNotes`, todas. */
  notes: ClientNote[];
  noteCount: number;
};

/**
 * El inicio del cliente con sesión: su ficha, su historial y las notas de su entrenador, en solo
 * lectura. RLS solo le deja leer lo suyo; el filtro por user_id y client_id lo deja claro. null si
 * su cuenta no está vinculada a ninguna ficha.
 */
export async function getClientHome(
  supabase: Db,
  userId: string,
  {
    sessionLimit = SESSIONS_PAGE_SIZE,
    allNotes = false,
  }: { sessionLimit?: number; allNotes?: boolean } = {},
): Promise<ClientHome | null> {
  const { data: client, error } = await supabase
    .from("clients")
    .select("id, name, trainer:profiles!clients_trainer_id_fkey(display_name)")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("No se ha podido leer la ficha", { cause: error });
  if (!client) return null;

  let notesQuery = supabase
    .from("notes")
    .select(noteCardColumns, { count: "exact" })
    .eq("client_id", client.id)
    .order("created_at", { ascending: false });
  if (!allNotes) notesQuery = notesQuery.limit(RECENT_NOTES);

  const [sessions, notes] = await Promise.all([
    supabase
      .from("training_sessions")
      .select(sessionCardColumns, { count: "exact" })
      .eq("client_id", client.id)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(sessionLimit),
    notesQuery,
  ]);
  if (sessions.error || notes.error) {
    throw new Error("No se ha podido leer el historial", {
      cause: sessions.error ?? notes.error,
    });
  }

  return {
    clientId: client.id,
    name: client.name,
    trainerName: client.trainer.display_name,
    sessions: sessions.data.map(toClientSession),
    sessionCount: sessions.count ?? sessions.data.length,
    notes: notes.data.map(toClientNote),
    noteCount: notes.count ?? notes.data.length,
  };
}
