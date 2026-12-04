import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { accessLinkState } from "@/lib/access-links/token";
import type { Database } from "@/lib/supabase/database.types";

type Db = SupabaseClient<Database>;
type Enums = Database["public"]["Enums"];

/** Sesiones que se muestran al abrir el historial. "Ver más" llega con F3-07 (#51). */
export const SESSIONS_PAGE_SIZE = 20;

/**
 * Acceso del cliente a su área:
 * - `active`: ya tiene cuenta.
 * - `pending`: tiene una invitación sin usar y sin caducar.
 * - `expired`: su invitación caducó sin usarse.
 * - `none`: nunca se le ha invitado (o se revocó la invitación).
 */
export type ClientAccess = "active" | "pending" | "expired" | "none";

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
  /** Fecha de la sesión si es una nota de sesión; null si es una nota general. */
  sessionDate: string | null;
};

export type ClientDetail = {
  id: string;
  name: string;
  level: Enums["client_level"];
  goal: string | null;
  startDate: string;
  status: Enums["client_status"];
  access: ClientAccess;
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
  now = new Date(),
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
      .select(
        "id, date, duration_min, type, intensity, objective, went_well, to_improve",
        { count: "exact" },
      )
      .eq("client_id", clientId)
      .eq("trainer_id", trainerId)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(SESSIONS_PAGE_SIZE),
    supabase
      .from("notes")
      .select("id, body, created_at, training_sessions(date)")
      .eq("client_id", clientId)
      .eq("trainer_id", trainerId)
      .order("created_at", { ascending: false }),
    supabase
      .from("invitations")
      .select("status, expires_at")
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

  const invite = invites.data[0];
  const access: ClientAccess = client.data.user_id
    ? "active"
    : invite
      ? accessLinkState(invite, now) === "pending"
        ? "pending"
        : "expired"
      : "none";

  return {
    id: client.data.id,
    name: client.data.name,
    level: client.data.level,
    goal: client.data.goal,
    startDate: client.data.start_date,
    status: client.data.status,
    access,
    sessions: sessions.data.map((session) => ({
      id: session.id,
      date: session.date,
      durationMin: session.duration_min,
      type: session.type,
      intensity: session.intensity,
      summary: session.objective ?? session.went_well ?? session.to_improve,
    })),
    sessionCount: sessions.count ?? sessions.data.length,
    notes: notes.data.map((note) => ({
      id: note.id,
      body: note.body,
      createdAt: note.created_at,
      sessionDate: note.training_sessions?.date ?? null,
    })),
  };
}
