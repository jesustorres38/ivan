import { homePathByRole } from "@/lib/auth/roles";

/** Rutas de la zona del cliente. */
export const clientHomePath = homePathByRole.client;

/** Parámetro del inicio que muestra todas las notas, no solo las recientes. */
export const allNotesParam = "notes";

/**
 * El inicio con las `sessions` más recientes del historial ("Ver más") y, si se estaban viendo,
 * todas las notas.
 */
export function clientHomePathWith({
  sessions,
  allNotes = false,
}: {
  sessions?: number;
  allNotes?: boolean;
}) {
  const params = new URLSearchParams();
  if (allNotes) params.set(allNotesParam, "all");
  if (sessions) params.set("sessions", String(sessions));
  const query = params.toString();
  return query ? `${clientHomePath}?${query}` : clientHomePath;
}

/** Detalle de una de sus sesiones, en solo lectura. */
export function clientSessionPath(sessionId: string) {
  return `${clientHomePath}/sessions/${sessionId}`;
}
