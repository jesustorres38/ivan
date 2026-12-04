import { createTranslator } from "next-intl";

import { defaultLocale } from "./request";

export const locales = ["es", "en"] as const;
export type Locale = (typeof locales)[number];

export function toLocale(value: string | null | undefined): Locale {
  return locales.includes(value as Locale) ? (value as Locale) : defaultLocale;
}

/**
 * Textos en un idioma concreto, que no tiene por qué ser el de quien usa la app. Sirve para los
 * mensajes que se envían a otra persona (p. ej. el de WhatsApp, en el idioma del destinatario).
 */
export async function getTranslatorFor<Namespace extends string>(
  locale: string | null | undefined,
  namespace: Namespace,
) {
  const resolved = toLocale(locale);
  const messages = (await import(`../../messages/${resolved}.json`)).default;
  return createTranslator({ locale: resolved, messages, namespace });
}
