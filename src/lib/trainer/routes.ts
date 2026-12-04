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

/** Nueva sesión de un cliente: F3-05 (#49). */
export function newSessionPath(clientId: string) {
  return `/clients/${clientId}/sessions/new`;
}

/** Editar cliente. */
export function editClientPath(clientId: string) {
  return `/clients/${clientId}/edit`;
}
