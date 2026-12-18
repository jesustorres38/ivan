import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/sentry/options";

/** Sentry en el navegador: errores sin capturar y promesas rechazadas. Ver src/lib/sentry/options.ts. */
Sentry.init(sentryOptions);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
