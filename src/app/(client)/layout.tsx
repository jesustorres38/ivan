import { requireRole } from "@/lib/auth/session";

// Depende de la sesión: siempre se resuelve en el servidor al recibir la petición.
export const instant = false;

/** Zona del cliente: cualquier otro rol vuelve a su pantalla de inicio. */
export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("client");
  return children;
}
