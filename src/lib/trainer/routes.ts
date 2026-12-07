/** Rutas de la zona del entrenador. Algunas pantallas llegan en otras issues de la fase 3. */
export const clientsPath = "/clients";

/** Crear cliente. */
export const newClientPath = "/clients/new";

/** Ajustes: provisional, solo con "Cerrar sesión", hasta F5-04 (#71). */
export const settingsPath = "/settings";

/** Detalle del cliente: F3-04 (#47). */
export function clientPath(clientId: string) {
  return `/clients/${clientId}`;
}

/** Detalle del cliente con las `sessions` más recientes del historial ("Ver más"). */
export function clientHistoryPath(clientId: string, sessions: number) {
  return `${clientPath(clientId)}?sessions=${sessions}`;
}

/** De dónde se abre "Nueva sesión": al guardar se vuelve allí. Por defecto, la lista. */
export type NewSessionOrigin = "list" | "detail";

/** Nueva sesión de un cliente. */
export function newSessionPath(
  clientId: string,
  from: NewSessionOrigin = "list",
) {
  const path = `/clients/${clientId}/sessions/new`;
  return from === "detail" ? `${path}?from=detail` : path;
}

/** Parámetro de la lista que muestra "Sesión guardada" (lleva el id del cliente). */
export const sessionSavedParam = "sessionSaved";

/** Acceso a la app de un cliente: invitación y estado. */
export function clientAccessPath(clientId: string) {
  return `/clients/${clientId}/access`;
}

/** Editar cliente. */
export function editClientPath(clientId: string) {
  return `/clients/${clientId}/edit`;
}

/** Detalle de una sesión. */
export function sessionPath(clientId: string, sessionId: string) {
  return `/clients/${clientId}/sessions/${sessionId}`;
}

/** Editar una sesión. */
export function editSessionPath(clientId: string, sessionId: string) {
  return `${sessionPath(clientId, sessionId)}/edit`;
}

/** Parámetro del detalle del cliente que muestra "Sesión borrada". */
export const sessionDeletedParam = "sessionDeleted";

/** Pestaña Notas del detalle del cliente: a ella se vuelve desde una nota. */
export function clientNotesPath(clientId: string) {
  return `${clientPath(clientId)}?tab=notes`;
}

/** Nueva nota general de un cliente. */
export function newNotePath(clientId: string) {
  return `/clients/${clientId}/notes/new`;
}

/** Editar (y borrar) una nota general. */
export function editNotePath(clientId: string, noteId: string) {
  return `/clients/${clientId}/notes/${noteId}/edit`;
}

/** Parámetro del detalle del cliente que muestra "Nota borrada". */
export const noteDeletedParam = "noteDeleted";
