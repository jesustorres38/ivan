import { z } from "zod";

import { NOTE_MAX } from "@/lib/notes/schema";

import {
  durationPresets,
  intensityLevels,
  SESSION_TEXT_MAX,
  sessionTypes,
  type SessionFormValues,
} from "./schema";

/**
 * Borrador del formulario de nueva sesión, guardado en el dispositivo (localStorage) mientras se
 * escribe: si la cobertura del gimnasio falla o se recarga la página, no se pierde nada.
 *
 * Cada borrador recuerda la sesión más reciente del cliente cuando se empezó (`base`). Si al volver
 * al formulario el cliente ya tiene otra más reciente, el borrador se guardó (o se registró una
 * sesión desde otro sitio) y se descarta. Así se borra al guardar sin depender de JavaScript ni de
 * la hora del móvil.
 */

const VERSION = 1;

const valuesSchema = z.object({
  date: z.string().max(10),
  duration: z.enum([...durationPresets, "other"]),
  durationCustom: z.string().max(10),
  type: z.union([z.literal(""), z.enum(sessionTypes)]),
  intensity: z.union([z.literal(""), z.enum(intensityLevels)]),
  objective: z.string().max(SESSION_TEXT_MAX),
  toImprove: z.string().max(SESSION_TEXT_MAX),
  wentWell: z.string().max(SESSION_TEXT_MAX),
  // Llegaron con la nota (#54): un borrador de antes no los tiene y sigue valiendo
  addNote: z.boolean().default(false),
  note: z.string().max(NOTE_MAX).default(""),
}) satisfies z.ZodType<SessionFormValues>;

const draftSchema = z.object({
  version: z.literal(VERSION),
  /** Id de la sesión más reciente del cliente al empezar el borrador, o null si no tenía. */
  base: z.string().nullable(),
  values: valuesSchema,
});

/** Un borrador por entrenador y cliente: en un móvil compartido nadie ve el de otro. */
export function sessionDraftKey(trainerId: string, clientId: string) {
  return `ivanbcn:session-draft:${trainerId}:${clientId}`;
}

/** localStorage puede no existir o fallar (modo privado, cuota llena): el borrador es una ayuda. */
function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** El borrador vigente, o null. Uno roto o ya guardado se borra. */
export function readSessionDraft(
  key: string,
  base: string | null,
): SessionFormValues | null {
  const store = storage();
  try {
    const raw = store?.getItem(key);
    if (!raw) return null;
    const draft = draftSchema.safeParse(JSON.parse(raw));
    if (draft.success && draft.data.base === base) return draft.data.values;
  } catch {
    // JSON roto: se descarta
  }
  clearSessionDraft(key);
  return null;
}

/** Guarda el borrador. Devuelve si se ha podido. */
export function writeSessionDraft(
  key: string,
  base: string | null,
  values: SessionFormValues,
) {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(
      key,
      JSON.stringify({ version: VERSION, base, values: pickValues(values) }),
    );
    return true;
  } catch {
    // Sin sitio: se sigue sin borrador
    return false;
  }
}

export function clearSessionDraft(key: string) {
  try {
    storage()?.removeItem(key);
  } catch {
    // Nada que hacer
  }
}

const fields = Object.keys(valuesSchema.shape) as (keyof SessionFormValues)[];

/** Solo los campos del formulario: el interruptor como sí/no y el resto como texto. */
function pickValues(values: Partial<SessionFormValues>) {
  return Object.fromEntries(
    fields.map((field) => [
      field,
      field === "addNote"
        ? Boolean(values[field])
        : String(values[field] ?? ""),
    ]),
  ) as SessionFormValues;
}

/** Si el formulario está como al abrirlo: entonces no hace falta borrador. */
export function isUntouched(
  values: Partial<SessionFormValues>,
  defaults: SessionFormValues,
) {
  const current = pickValues(values);
  return fields.every((field) => current[field] === defaults[field]);
}
