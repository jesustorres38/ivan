import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

import { defaultLocale } from "@/i18n/routing";
import { appName, backgroundColor, icons, themeColor } from "@/lib/pwa/config";

/**
 * Manifest de la app instalable (F5-06). Next.js lo sirve en /manifest.webmanifest y lo enlaza
 * en todas las páginas.
 *
 * Un solo manifest para los dos idiomas: la app arranca en la raíz, que lleva a cada usuario a
 * su idioma (el de su perfil, o el de la cookie y el navegador si no tiene sesión).
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations({
    locale: defaultLocale,
    namespace: "Metadata",
  });

  return {
    id: "/",
    name: appName,
    short_name: appName,
    description: t("description"),
    lang: defaultLocale,
    start_url: "/",
    scope: "/",
    // Pantalla completa, sin la barra del navegador
    display: "standalone",
    orientation: "portrait",
    theme_color: themeColor,
    background_color: backgroundColor,
    icons: [
      ...icons.any.map((icon) => ({
        ...icon,
        type: "image/png",
        purpose: "any" as const,
      })),
      { ...icons.maskable, type: "image/png", purpose: "maskable" },
    ],
  };
}
