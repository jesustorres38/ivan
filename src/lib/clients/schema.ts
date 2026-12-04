import { z } from "zod";

import type { Database } from "@/lib/supabase/database.types";

export const clientLevels = [
  "beginner",
  "intermediate",
  "advanced",
] as const satisfies readonly Database["public"]["Enums"]["client_level"][];

/** Errores de cada campo. Son códigos: el texto está en los mensajes (ClientForm.errors). */
export type ClientFieldError =
  | "nameRequired"
  | "nameTooLong"
  | "emailInvalid"
  | "emailTaken"
  | "levelInvalid"
  | "goalTooLong";

export const CLIENT_NAME_MAX = 100;
export const CLIENT_GOAL_MAX = 500;
const EMAIL_MAX = 254;
const emailInvalid = "emailInvalid" satisfies ClientFieldError;

/**
 * Datos del formulario de cliente. El mismo esquema valida en el navegador (React Hook Form) y en
 * la Server Action. Los límites son los de las restricciones de la tabla `clients`.
 * El email y el objetivo son opcionales: vacíos se guardan como null.
 */
export const clientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "nameRequired" satisfies ClientFieldError })
    .max(CLIENT_NAME_MAX, { error: "nameTooLong" satisfies ClientFieldError }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(
      z.union([
        z.literal("", { error: emailInvalid }),
        z
          .email({ error: emailInvalid })
          .max(EMAIL_MAX, { error: emailInvalid }),
      ]),
    )
    .transform((email) => email || null),
  level: z.enum(clientLevels, {
    error: "levelInvalid" satisfies ClientFieldError,
  }),
  goal: z
    .string()
    .trim()
    .max(CLIENT_GOAL_MAX, { error: "goalTooLong" satisfies ClientFieldError })
    .transform((goal) => goal || null),
});

/** Lo que escribe el entrenador en el formulario. */
export type ClientFormValues = z.input<typeof clientSchema>;
/** Lo que se guarda, ya limpio. */
export type ClientData = z.output<typeof clientSchema>;

export type ClientField = keyof ClientFormValues;

/** Primer error de cada campo, como códigos. */
export function clientFieldErrors(error: z.ZodError) {
  const errors: Partial<Record<ClientField, ClientFieldError>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as ClientField;
    errors[field] ??= issue.message as ClientFieldError;
  }
  return errors;
}
