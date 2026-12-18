import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/sentry/options";

/** Sentry en el servidor (Node.js) y en el edge (proxy). Ver src/lib/sentry/options.ts. */
export function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" ||
    process.env.NEXT_RUNTIME === "edge"
  ) {
    Sentry.init(sentryOptions);
  }
}

/** Errores de Server Components, Server Actions, rutas y proxy. */
export const onRequestError = Sentry.captureRequestError;
