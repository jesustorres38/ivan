import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Commissioner, Reddit_Mono } from "next/font/google";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import { isLocale, locales } from "@/i18n/routing";
import { appName, icons, serviceWorkerUrl, themeColor } from "@/lib/pwa/config";

import "../globals.css";

// Tipografías del design system (docs/design-system.md, "Typography")
const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const commissioner = Commissioner({
  variable: "--font-commissioner",
  subsets: ["latin"],
});

const redditMono = Reddit_Mono({
  variable: "--font-reddit-mono",
  subsets: ["latin"],
  weight: ["500"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");

  return {
    title: appName,
    description: t("description"),
    // iPhone: icono de la pantalla de inicio y abrir a pantalla completa al instalarla
    icons: { apple: icons.apple },
    appleWebApp: { capable: true, title: appName, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = { themeColor };

/** Con cacheComponents, cada parámetro raíz necesita sus valores conocidos para el build. */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  // /fr/... o cualquier otro primer segmento que no sea un idioma de la app.
  if (!isLocale(locale)) notFound();

  return (
    <html
      lang={locale}
      className={`${barlowCondensed.variable} ${commissioner.variable} ${redditMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/* Registra el service worker (src/sw.ts). Sin guardar las páginas visitadas ni recargar al
            volver la conexión: se perdería lo escrito en un formulario. En desarrollo, apagado. */}
        <SerwistProvider
          swUrl={serviceWorkerUrl}
          disable={process.env.NODE_ENV === "development"}
          cacheOnNavigation={false}
          reloadOnOnline={false}
        >
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </SerwistProvider>
      </body>
    </html>
  );
}
