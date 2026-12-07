import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  clientAccess,
  latestInviteColumns,
  type ClientAccess,
} from "@/lib/clients/access";
import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;
type Enums = Database["public"]["Enums"];

/** Sesiones que se muestran al abrir el historial; "Ver más" trae otras tantas. */
export const SESSIONS_PAGE_SIZE = 20;
/** Tope de sesiones de una sola vez, para que un ?sessions= enorme no pida la tabla entera. */
export const SESSIONS_MAX = 1000;

/**
 * Cuántas sesiones del historial mostrar según ?sessions= de la URL: múltiplos de la página, de
 * SESSIONS_PAGE_SIZE a SESSIONS_MAX. Cualquier otra cosa da la primera página.
 */
export function sessionLimit(param: string | string[] | undefined) {
  const value = Number(Array.isArray(param) ? param[0] : param);
  if (!Number.isInteger(value) || value <= SESSIONS_PAGE_SIZE)
    return SESSIONS_PAGE_SIZE;
  return Math.min(
    Math.ceil(value / SESSIONS_PAGE_SIZE) * SESSIONS_PAGE_SIZE,
    SESSIONS_MAX,
  );
}

export type { ClientAccess };

export type ClientSession = {
  id: string;
  date: string;
  durationMin: number;
  type: Enums["session_type"];
  intensity: number | null;
  /** Lo que se ve en la tarjeta: el objetivo o, si no hay, lo que salió bien o lo que mejorar. */
  summary: string | null;
};

export type ClientNote = {
  id: string;
  body: string;
  createdAt: string;
  /** Sesión de la nota y su fecha; null en una nota general. */
  sessionId: string | null;
  sessionDate: string | null;
};

/** Columnas de training_sessions que necesita una tarjeta del historial. */
export const sessionCardColumns =
  "id, date, duration_min, type, intensity, objective, went_well, to_improve";

/** Columnas de notes que necesita una tarjeta de nota, con la fecha de su sesión. */
export const noteCardColumns =
  "id, body, created_at, session_id, training_sessions(date)";

type Tables = Database["public"]["Tables"];

export function toClientSession(
  row: Pick<
    Tables["training_sessions"]["Row"],
    | "id"
    | "date"
    | "duration_min"
    | "type"
    | "intensity"
    | "objective"
    | "went_well"
    | "to_improve"
  >,
): ClientSession {
  return {
    id: row.id,
    date: row.date,
    durationMin: row.duration_min,
    type: row.type,
    intensity: row.intensity,
    summary: row.objective ?? row.went_well ?? row.to_improve,
  };
}

export function toClientNote(
  row: Pick<
    Tables["notes"]["Row"],
    "id" | "body" | "created_at" | "session_id"
  > & { training_sessions: { date: string } | null },
): ClientNote {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    sessionId: row.session_id,
    sessionDate: row.training_sessions?.date ?? null,
  };
}

export type ClientDetail = {
  id: string;
  name: string;
  level: Enums["client_level"];
  goal: string | null;
  startDate: string;
  status: Enums["client_status"];
  access: ClientAccess;
  /** Las más recientes primero (por fecha y, en el mismo día, la última registrada). */
  sessions: ClientSession[];
  sessionCount: number;
  notes: ClientNote[];
};

/**
 * Un cliente del entrenador con su historial y sus notas, o null si no existe o es de otro
 * entrenador. RLS ya lo garantiza; el filtro por trainer_id es una segunda barrera.
 */
export async function getClientDetail(
  supabase: Db,
  trainerId: string,
  clientId: string,
  {
    sessionLimit = SESSIONS_PAGE_SIZE,
    now = new Date(),
  }: { sessionLimit?: number; now?: Date } = {},
): Promise<ClientDetail | null> {
  const [client, sessions, notes, invites] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, level, goal, start_date, status, user_id")
      .eq("id", clientId)
      .eq("trainer_id", trainerId)
      .maybeSingle(),
    supabase
      .from("training_sessions")
      .select(sessionCardColumns, { count: "exact" })
      .eq("client_id", clientId)
      .eq("trainer_id", trainerId)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(sessionLimit),
    supabase
      .from("notes")
      .select(noteCardColumns)
      .eq("client_id", clientId)
      .eq("trainer_id", trainerId)
      .order("created_at", { ascending: false }),
    supabase
      .from("invitations")
      .select(latestInviteColumns)
      .eq("client_id", clientId)
      .eq("type", "invite")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  if (client.error || sessions.error || notes.error || invites.error) {
    throw new Error("No se ha podido leer el cliente", {
      cause: client.error ?? sessions.error ?? notes.error ?? invites.error,
    });
  }
  if (!client.data) return null;

  const access = clientAccess(client.data.user_id, invites.data[0], now);

  return {
    id: client.data.id,
    name: client.data.name,
    level: client.data.level,
    goal: client.data.goal,
    startDate: client.data.start_date,
    status: client.data.status,
    access,
    sessions: sessions.data.map(toClientSession),
    sessionCount: sessions.count ?? sessions.data.length,
    notes: notes.data.map(toClientNote),
  };
}
