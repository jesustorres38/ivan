import { z } from "zod";

import type { Database } from "@/lib/supabase/database.types";

export const sessionTypes = [
  "technique",
  "sparring",
  "physical",
  "bag_mitts",
  "other",
] as const satisfies readonly Database["public"]["Enums"]["session_type"][];

/** Duraciones con botón propio. Cualquier otra se escribe en "Otra". */
export const durationPresets = ["30", "45", "60", "90"] as const;
export type DurationChoice = (typeof durationPresets)[number] | "other";

/** Duración al abrir el formulario si el cliente aún no tiene sesiones. */
export const DEFAULT_DURATION_MIN = 60;

export const intensityLevels = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
] as const;

/** Límites de la tabla `training_sessions`. */
export const DURATION_MIN = 1;
export const DURATION_MAX = 600;
export const SESSION_TEXT_MAX = 2000;
/** Límite de `notes.body`. */
export const NOTE_MAX = 5000;
const EARLIEST_DATE = "2000-01-01";

/** Errores de cada campo. Son códigos: el texto está en los mensajes (SessionForm.errors). */
export type SessionFieldError =
  | "dateInvalid"
  | "dateInFuture"
  | "durationInvalid"
  | "typeRequired"
  | "intensityInvalid"
  | "textTooLong"
  | "noteTooLong";

const text = z
  .string()
  .trim()
  .max(SESSION_TEXT_MAX, { error: "textTooLong" satisfies SessionFieldError })
  .transform((value) => value || null);

/**
 * Un grupo de radios sin ninguna marcada llega como null de React Hook Form (p. ej. al quitar la
 * intensidad y salir del campo): para el esquema es lo mismo que "", nada elegido. Se mantiene el
 * tipo del esquema de dentro, para que los valores del formulario sigan siendo strings.
 */
function radioGroup<T extends z.ZodType>(schema: T): T {
  return z.preprocess((value) => value ?? "", schema) as unknown as T;
}

function isRealDate(value: string) {
  // "2026-02-30" pasa la expresión regular pero no es una fecha: Date la movería a marzo
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/**
 * Datos del formulario de sesión. El mismo esquema valida en el navegador y en la Server Action.
 * `today` es la fecha de hoy (YYYY-MM-DD) en la zona del gimnasio: no se aceptan sesiones futuras.
 */
export function sessionSchema(today: string) {
  return z
    .object({
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, {
          error: "dateInvalid" satisfies SessionFieldError,
        })
        .refine((value) => isRealDate(value) && value >= EARLIEST_DATE, {
          error: "dateInvalid" satisfies SessionFieldError,
        })
        // Las fechas ISO se comparan bien como texto
        .refine((value) => value <= today, {
          error: "dateInFuture" satisfies SessionFieldError,
        }),
      duration: z.enum([...durationPresets, "other"], {
        error: "durationInvalid" satisfies SessionFieldError,
      }),
      durationCustom: z.string().trim(),
      // Empieza vacío (""): hay que elegirlo
      type: radioGroup(
        z.string().pipe(
          z.enum(sessionTypes, {
            error: "typeRequired" satisfies SessionFieldError,
          }),
        ),
      ),
      intensity: radioGroup(
        z.union([z.literal(""), z.enum(intensityLevels)], {
          error: "intensityInvalid" satisfies SessionFieldError,
        }),
      ),
      objective: text,
      toImprove: text,
      wentWell: text,
      // Interruptor "Añadir nota": la nota solo cuenta si está encendido
      addNote: z.boolean(),
      note: z.string().trim(),
    })
    .superRefine((values, ctx) => {
      if (values.addNote && values.note.length > NOTE_MAX) {
        ctx.addIssue({
          code: "custom",
          path: ["note"],
          message: "noteTooLong" satisfies SessionFieldError,
        });
      }
      if (values.duration !== "other") return;
      const minutes = Number(values.durationCustom);
      if (
        !/^\d+$/.test(values.durationCustom) ||
        minutes < DURATION_MIN ||
        minutes > DURATION_MAX
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["durationCustom"],
          message: "durationInvalid" satisfies SessionFieldError,
        });
      }
    })
    .transform((values) => ({
      date: values.date,
      duration_min: Number(
        values.duration === "other" ? values.durationCustom : values.duration,
      ),
      type: values.type,
      intensity: values.intensity ? Number(values.intensity) : null,
      objective: values.objective,
      to_improve: values.toImprove,
      went_well: values.wentWell,
      /** Texto de la nota de la sesión, o null si no lleva (interruptor apagado o vacía). */
      note: (values.addNote && values.note) || null,
    }));
}

type SessionSchema = ReturnType<typeof sessionSchema>;

/** Lo que escribe el entrenador. */
export type SessionFormValues = z.input<SessionSchema>;
/** Lo que se guarda, ya limpio: la sesión con los nombres de las columnas y su nota. */
export type SessionData = z.output<SessionSchema>;

/**
 * Lo que envía el formulario, tal como lo espera el esquema. Sin JavaScript también funciona: el
 * interruptor es una casilla que solo llega si está encendida.
 */
export function sessionFormInput(formData: FormData) {
  const field = (name: string) => formData.get(name) ?? "";
  return {
    date: field("date"),
    duration: field("duration"),
    durationCustom: field("durationCustom"),
    type: field("type"),
    intensity: field("intensity"),
    objective: field("objective"),
    toImprove: field("toImprove"),
    wentWell: field("wentWell"),
    addNote: formData.has("addNote"),
    note: field("note"),
  };
}

export type SessionField = keyof SessionFormValues;

/** Primer error de cada campo, como códigos. */
export function sessionFieldErrors(error: z.ZodError) {
  const errors: Partial<Record<SessionField, SessionFieldError>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as SessionField;
    errors[field] ??= issue.message as SessionFieldError;
  }
  return errors;
}

/** Cómo se muestra una duración en el formulario: su botón o "Otra" con los minutos escritos. */
export function durationChoice(minutes: number): {
  duration: DurationChoice;
  durationCustom: string;
} {
  const preset = durationPresets.find((value) => Number(value) === minutes);
  return preset
    ? { duration: preset, durationCustom: "" }
    : { duration: "other", durationCustom: String(minutes) };
}
