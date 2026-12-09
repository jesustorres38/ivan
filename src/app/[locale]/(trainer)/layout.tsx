import { requireRole } from "@/lib/auth/session";

// Depende de la sesión: siempre se resuelve en el servidor al recibir la petición.
export const instant = false;

/** Zona del entrenador: cualquier otro rol vuelve a su pantalla de inicio. */
export default async function TrainerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("trainer");
  return children;
}
