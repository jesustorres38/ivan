import type messages from "../messages/es.json";
import type { formats } from "./i18n/formats";
import type { routing } from "./i18n/routing";

/**
 * Tipos de next-intl: los idiomas de la app y las claves de los mensajes (las del español; el test
 * de mensajes comprueba que el inglés tiene las mismas). Usar una clave que no existe, en
 * t("...") o en useTranslations("..."), es un error de tipos y hace fallar el CI. Lo mismo con los
 * nombres de los formatos de fecha (src/i18n/formats.ts).
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
    Formats: typeof formats;
  }
}
