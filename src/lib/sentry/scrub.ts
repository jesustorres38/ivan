import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

/**
 * Lo que se quita de los eventos antes de que salgan hacia Sentry (F6-03, #81): ningún dato
 * personal ni nada que dé acceso a una cuenta.
 *
 * - El token de los enlaces de acceso va en la ruta (/access/<token>): con él se entra en una
 *   cuenta. Se sustituye por un marcador.
 * - Query string y hash de las URLs: pueden llevar búsquedas con nombres de clientes.
 * - Usuario, cookies (la sesión de Supabase), cabeceras y cuerpo de la petición.
 * - Emails escritos en mensajes de error.
 */

const ACCESS_TOKEN = /(\/access\/)[^/?#\s]+/g;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

/** URL o ruta sin token de acceso, query string ni hash. */
export function scrubUrl(url: string): string {
  const withoutQuery = url.replace(/[?#].*$/, "");
  return withoutQuery.replace(ACCESS_TOKEN, "$1[token]");
}

/** Texto libre (mensajes, valores de excepciones) sin emails ni tokens de acceso. */
export function scrubText(text: string): string {
  return text.replace(EMAIL, "[email]").replace(ACCESS_TOKEN, "$1[token]");
}

const URL_FIELDS = ["url", "from", "to"];
const SAFE_FIELDS = ["method", "status_code", "logger"];

/**
 * De los datos de una miga solo quedan URLs limpias y campos sin contenido. El resto fuera: las
 * de consola llevan los argumentos originales, con el mensaje de error sin limpiar.
 */
function scrubBreadcrumbData(data: Record<string, unknown>) {
  const kept: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (URL_FIELDS.includes(key) && typeof value === "string") {
      kept[key] = scrubUrl(value);
    } else if (SAFE_FIELDS.includes(key)) {
      kept[key] = value;
    }
  }
  return kept;
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  if (breadcrumb.data) breadcrumb.data = scrubBreadcrumbData(breadcrumb.data);
  if (breadcrumb.message) breadcrumb.message = scrubText(breadcrumb.message);
  return breadcrumb;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  delete event.server_name;

  if (event.request) {
    const { url, method } = event.request;
    event.request = {
      ...(url ? { url: scrubUrl(url) } : {}),
      ...(method ? { method } : {}),
    };
  }

  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
  }

  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  if (event.tags) {
    for (const [key, value] of Object.entries(event.tags)) {
      if (typeof value === "string") event.tags[key] = scrubText(value);
    }
  }

  event.breadcrumbs = event.breadcrumbs?.map(scrubBreadcrumb);
  return event;
}
