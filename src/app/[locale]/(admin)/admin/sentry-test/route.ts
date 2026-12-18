import { requireRole } from "@/lib/auth/session";

/**
 * Error de prueba para comprobar Sentry en un entorno desplegado (F6-03, #81): solo el admin.
 * Abrir /es/admin/sentry-test?q=Lucía y buscar el evento en Sentry. El email y la búsqueda del
 * mensaje y de la URL tienen que llegar quitados ([email], sin query string).
 */
export async function GET() {
  await requireRole("admin");
  throw new Error(
    "Error de prueba de Sentry (#81) lanzado por prueba@example.com",
  );
}
