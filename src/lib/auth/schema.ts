import { z } from "zod";

/**
 * Datos del formulario de login. Solo se comprueba que llegan: la longitud mínima de la
 * contraseña la exige Supabase al crearla, y aquí cualquier fallo da el mismo error genérico.
 */
export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1),
});
