"use server";

import { redirectTo } from "@/i18n/redirect";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { appTimeZone, todayIn } from "@/lib/clients/last-session";
import { createSession } from "@/lib/sessions/save";
import {
  sessionFieldErrors,
  sessionFormInput,
  sessionSchema,
  type SessionField,
  type SessionFieldError,
} from "@/lib/sessions/schema";
import { createClient } from "@/lib/supabase/server";
import {
  clientPath,
  clientsPath,
  sessionSavedParam,
  type NewSessionOrigin,
} from "@/lib/trainer/routes";

export type SessionFormState = {
  fieldErrors?: Partial<Record<SessionField, SessionFieldError>>;
  error?: "notFound" | "unexpected";
};

/**
 * Registra una sesión y vuelve a donde se abrió el formulario: a la lista, con el aviso de
 * "Sesión guardada", o al detalle del cliente, donde ya aparece arriba del historial.
 */
export async function createSessionAction(
  clientId: string,
  from: NewSessionOrigin,
  _prev: SessionFormState,
  formData: FormData,
): Promise<SessionFormState> {
  const trainer = await requireRole("trainer");

  // Los argumentos enlazados llegan del navegador
  if (!z.uuid().safeParse(clientId).success) return { error: "notFound" };

  const parsed = sessionSchema(todayIn(appTimeZone)).safeParse(
    sessionFormInput(formData),
  );
  if (!parsed.success) return { fieldErrors: sessionFieldErrors(parsed.error) };

  const result = await createSession(
    await createClient(),
    trainer.id,
    clientId,
    parsed.data,
  );
  if (!result.ok) return { error: result.error };

  return redirectTo(
    from === "detail"
      ? clientPath(clientId)
      : `${clientsPath}?${sessionSavedParam}=${clientId}`,
  );
}
