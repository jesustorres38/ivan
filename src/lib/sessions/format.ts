import "server-only";

import { connection } from "next/server";
import { getFormatter, getTranslations } from "next-intl/server";

import { dateOnly } from "@/i18n/formats";
import {
  appTimeZone,
  describeLastSession,
  todayIn,
} from "@/lib/clients/last-session";
import type { Database } from "@/lib/supabase/database.types";

type SessionType = Database["public"]["Enums"]["session_type"];

/**
 * Cómo se muestran las fechas y el resumen de las sesiones en los historiales del entrenador y del
 * cliente, para que los dos digan lo mismo.
 */
export async function getSessionFormat() {
  // "Hoy" y "Ayer" dependen de la fecha de la petición. Con cacheComponents no se puede leer la
  // hora mientras Next.js prerenderiza: connection() marca la página como dinámica antes (#156).
  await connection();
  const [t, tDetail, tType, format] = await Promise.all([
    getTranslations("ClientDetail"),
    getTranslations("SessionDetail"),
    getTranslations("SessionType"),
    getFormatter(),
  ]);
  const today = todayIn(appTimeZone);

  /** Fecha corta de un día (YYYY-MM-DD), con el año solo si no es el actual. */
  function shortDate(date: string) {
    // Los días se formatean en UTC para que no cambien de día
    return format.dateTime(
      dateOnly(date),
      date.slice(0, 4) === today.slice(0, 4) ? "dayNoYear" : "day",
    );
  }

  /** "Hoy", "Ayer" o la fecha corta. */
  function dayText(date: string) {
    const day = describeLastSession(date, today);
    return day.kind === "today" || day.kind === "yesterday"
      ? t(day.kind)
      : shortDate(date);
  }

  /** Fecha completa del detalle de una sesión: "Hoy, 4 dic 2026", "Ayer, …" o la fecha. */
  function longDayText(date: string) {
    const full = format.dateTime(dateOnly(date), "day");
    const day = describeLastSession(date, today);
    return day.kind === "today" || day.kind === "yesterday"
      ? tDetail("relativeDate", { day: day.kind, date: full })
      : full;
  }

  /** El día (en la zona horaria de la app) de un instante, p. ej. cuándo se escribió una nota. */
  function dayOf(timestamp: string) {
    return todayIn(appTimeZone, new Date(timestamp));
  }

  /** "Técnica · 45 min · Int. 7/10": tipo, duración y, si la hay, intensidad. */
  function sessionMeta(session: {
    type: SessionType;
    durationMin: number;
    intensity: number | null;
  }) {
    return [
      tType(session.type),
      t("session.duration", { minutes: session.durationMin }),
      session.intensity === null
        ? null
        : t("session.intensity", { value: session.intensity }),
    ]
      .filter(Boolean)
      .join(" · ");
  }

  return { shortDate, dayText, longDayText, dayOf, sessionMeta };
}
