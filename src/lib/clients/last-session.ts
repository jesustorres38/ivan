/**
 * Zona horaria del gimnasio. Decide qué es "hoy" al mostrar la última sesión: el servidor de
 * Netlify va en UTC y, sin esto, una sesión registrada a las 00:30 saldría como de ayer.
 */
export const appTimeZone = "Europe/Madrid";

/** Fecha de hoy (YYYY-MM-DD) en una zona horaria. */
export function todayIn(timeZone: string, now = new Date()): string {
  // en-CA da el formato ISO (2026-12-04)
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export type LastSession =
  | { kind: "none" }
  | { kind: "today" }
  | { kind: "yesterday" }
  | { kind: "date"; date: Date; withYear: boolean };

/**
 * Cómo mostrar la fecha de la última sesión. Las fechas son `date` (sin hora), así que se comparan
 * como días: "hoy", "ayer" o la fecha, con el año solo si no es el actual.
 */
export function describeLastSession(
  date: string | null,
  today: string,
): LastSession {
  if (!date) return { kind: "none" };

  const days = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) /
      86_400_000,
  );
  if (days === 0) return { kind: "today" };
  if (days === 1) return { kind: "yesterday" };

  return {
    kind: "date",
    // Medianoche UTC: se formatea con timeZone "UTC" para que no cambie de día
    date: new Date(`${date}T00:00:00Z`),
    withYear: date.slice(0, 4) !== today.slice(0, 4),
  };
}
