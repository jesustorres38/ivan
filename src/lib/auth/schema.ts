import { z } from "zod";

/**
 * Datos del formulario de login. Solo se comprueba que llegan: la longitud mínima de la
 * contraseña la exige Supabase al crearla, y aquí cualquier fallo da el mismo error genérico.
 */
export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1),
});

/** Errores del formulario de contraseña nueva. Son códigos: el texto está en los mensajes. */
export type NewPasswordError = "tooShort" | "tooLong" | "mismatch";

export const PASSWORD_MIN_LENGTH = 12;
// Supabase guarda la contraseña con bcrypt, que solo usa los primeros 72 bytes.
const PASSWORD_MAX_BYTES = 72;

/** Contraseña nueva (alta y recuperación). Mínimo 12 caracteres, como exige Supabase. */
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, {
        error: "tooShort" satisfies NewPasswordError,
      })
      .refine(
        (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES,
        {
          error: "tooLong" satisfies NewPasswordError,
        },
      ),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "mismatch" satisfies NewPasswordError,
    path: ["confirmPassword"],
  });
