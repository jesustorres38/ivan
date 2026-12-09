import type { Formats } from "next-intl";

import { appTimeZone } from "@/lib/clients/last-session";

/**
 * Formatos de fecha de la app, con nombre, para que todas las pantallas escriban las fechas igual.
 * El orden, los nombres de los meses y la puntuación los pone el idioma (Intl): "4 dic 2026" en
 * español, "Dec 4, 2026" en inglés.
 *
 * - day / dayNoYear: un día sin hora (columnas `date`: fecha de la sesión, inicio del cliente). Se
 *   formatean en UTC a partir de dateOnly(), para que no cambien de día con la zona horaria.
 * - instantDay / instantDateTime: un instante (timestamptz: caducidad de un enlace), en la zona
 *   horaria del gimnasio.
 */
export const formats = {
  dateTime: {
    day: { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
    dayNoYear: { day: "numeric", month: "short", timeZone: "UTC" },
    instantDay: {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: appTimeZone,
    },
    instantDateTime: {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: appTimeZone,
    },
  },
} satisfies Formats;

/** Un día (YYYY-MM-DD) como fecha, a medianoche UTC: para los formatos day y dayNoYear. */
export function dateOnly(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}
