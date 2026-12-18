import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import packageJson from "./package.json" with { type: "json" };

// Netlify pone CONTEXT al compilar: production, deploy-preview, branch-deploy…
const sentryEnvironment = process.env.CONTEXT ?? "development";
const sentryRelease = `ivanbcn@${packageJson.version}`;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Para Sentry (src/lib/sentry/options.ts): entorno y versión, en el navegador y en el servidor
  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: sentryEnvironment,
  },
  async headers() {
    return [
      {
        // La URL lleva el token del enlace de acceso: que no llegue a otras webs en el Referer.
        // Sin idioma (el enlace que se comparte, que redirige) y con idioma (la página).
        source: "/access/:token",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      {
        source: "/:locale(es|en)/access/:token",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Carga src/i18n/request.ts
const withNextIntl = createNextIntlPlugin();

// Sube los source maps a Sentry (y no los publica) solo si hay SENTRY_AUTH_TOKEN, que está en
// Netlify. Sin él, en local y en CI, compila igual sin subir nada.
export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  release: { name: sentryRelease },
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  telemetry: false,
  silent: !process.env.CI,
});
