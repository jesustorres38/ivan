import { createTranslator } from "next-intl";

import { toLocale } from "./routing";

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
