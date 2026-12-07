import { z } from "zod";

/** Límite de `notes.body` (check de la tabla). */
export const NOTE_MAX = 5000;

/** Errores del texto de la nota. Son códigos: el texto está en los mensajes (NoteForm.errors). */
export type NoteFieldError = "bodyRequired" | "bodyTooLong";

/** Nota general de un cliente. El mismo esquema valida en el navegador y en la Server Action. */
export const noteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, { error: "bodyRequired" satisfies NoteFieldError })
    .max(NOTE_MAX, { error: "bodyTooLong" satisfies NoteFieldError }),
});

export type NoteFormValues = z.input<typeof noteSchema>;
export type NoteData = z.output<typeof noteSchema>;
