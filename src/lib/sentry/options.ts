import type {
  BrowserOptions,
  ExhaustiveDataCollection,
  NodeOptions,
} from "@sentry/nextjs";

import { scrubBreadcrumb, scrubEvent } from "./scrub";

/**
 * Configuración común de Sentry para el navegador, el servidor y el edge (F6-03, #81).
 *
 * - Sin NEXT_PUBLIC_SENTRY_DSN (local, CI y E2E) no se envía nada.
 * - Solo errores: sin trazas de rendimiento, sin Session Replay y sin datos personales
 *   (dataCollection lo apaga todo, y scrubEvent quita lo que pudiera colarse).
 * - Entorno (CONTEXT de Netlify) y versión (package.json): los fija next.config.ts al compilar.
 */
export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? "development",
  release: process.env.NEXT_PUBLIC_APP_VERSION
    ? `ivanbcn@${process.env.NEXT_PUBLIC_APP_VERSION}`
    : undefined,
  // Exhaustivo a propósito: si una versión del SDK añade una categoría, el build falla hasta
  // decidir si se recoge
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5,
  } satisfies ExhaustiveDataCollection,
  tracesSampleRate: 0,
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
} satisfies BrowserOptions & NodeOptions;
