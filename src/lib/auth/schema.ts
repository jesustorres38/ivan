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

/** La contraseña nueva: mínimo 12 caracteres, como exige Supabase, y como mucho 72 bytes. */
const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, {
    error: "tooShort" satisfies NewPasswordError,
  })
  .refine(
    (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES,
    {
      error: "tooLong" satisfies NewPasswordError,
    },
  );

function passwordsMatch(data: { password: string; confirmPassword: string }) {
  return data.password === data.confirmPassword;
}

const mismatch = {
  error: "mismatch" satisfies NewPasswordError,
  path: ["confirmPassword"],
};

/** Contraseña nueva (alta y recuperación). */
export const newPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine(passwordsMatch, mismatch);

/** Errores del formulario de "Cambiar contraseña" que se detectan antes de llamar a Supabase. */
export type ChangePasswordError = NewPasswordError | "currentRequired";

/**
 * Cambiar contraseña desde Ajustes: pide la actual. Aquí solo se comprueba que llega; si es
 * correcta lo decide Supabase Auth (`require_current_password`).
 */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, {
      error: "currentRequired" satisfies ChangePasswordError,
    }),
    password: newPassword,
    confirmPassword: z.string(),
  })
  .refine(passwordsMatch, mismatch);
