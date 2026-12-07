import "server-only";

import { headers } from "next/headers";

import { getTranslatorFor } from "@/i18n/translator";
import { accessLinkPath } from "@/lib/auth/routes";

/**
 * URL completa de un enlace de acceso, con el origen de la petición: el mismo dominio en local, en
 * los deploy previews y en producción.
 */
export async function accessLinkUrl(token: string) {
  const requestHeaders = await headers();
  const origin =
    requestHeaders.get("origin") ?? `https://${requestHeaders.get("host")}`;
  return new URL(accessLinkPath(token), origin).toString();
}

/** El nombre de pila, para el saludo del mensaje. */
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0];
}

/**
 * Mensaje de WhatsApp para invitar a un cliente. No sabemos su idioma hasta que tiene cuenta, así
 * que va en los dos: primero en español y debajo en inglés, con el enlace una sola vez al final.
 */
export async function clientInviteMessage(name: string, url: string) {
  const [es, en] = await Promise.all([
    getTranslatorFor("es", "ClientAccess.share"),
    getTranslatorFor("en", "ClientAccess.share"),
  ]);
  const values = { name: firstName(name) };
  return [es("invite", values), en("invite", values), url].join("\n");
}

/**
 * Mensaje de WhatsApp con el enlace de recuperación de un cliente. Ya tiene cuenta, así que va en
 * su idioma.
 */
export async function clientRecoveryMessage(
  name: string,
  locale: string,
  url: string,
) {
  const t = await getTranslatorFor(locale, "ClientAccess.share");
  return t("recovery", { name: firstName(name), link: url });
}
