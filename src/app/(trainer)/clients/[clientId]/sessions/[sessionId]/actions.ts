"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { appTimeZone, todayIn } from "@/lib/clients/last-session";
import { deleteSession, updateSession } from "@/lib/sessions/save";
import { sessionFieldErrors, sessionSchema } from "@/lib/sessions/schema";
import { createClient } from "@/lib/supabase/server";
import {
  clientPath,
  sessionDeletedParam,
  sessionPath,
} from "@/lib/trainer/routes";

import type { SessionFormState } from "../new/actions";

export type DeleteSessionState = { error?: "notFound" | "unexpected" };

/** Los argumentos enlazados llegan del navegador. */
function validIds(clientId: string, sessionId: string) {
  return (
    z.uuid().safeParse(clientId).success &&
    z.uuid().safeParse(sessionId).success
  );
}

/** Guarda los cambios de una sesión y vuelve a su detalle. */
export async function updateSessionAction(
  clientId: string,
  sessionId: string,
  _prev: SessionFormState,
  formData: FormData,
): Promise<SessionFormState> {
  const trainer = await requireRole("trainer");
  if (!validIds(clientId, sessionId)) return { error: "notFound" };

  const field = (name: string) => formData.get(name) ?? "";
  const parsed = sessionSchema(todayIn(appTimeZone)).safeParse({
    date: field("date"),
    duration: field("duration"),
    durationCustom: field("durationCustom"),
    type: field("type"),
    intensity: field("intensity"),
    objective: field("objective"),
    toImprove: field("toImprove"),
    wentWell: field("wentWell"),
  });
  if (!parsed.success) return { fieldErrors: sessionFieldErrors(parsed.error) };

  const result = await updateSession(
    await createClient(),
    trainer.id,
    clientId,
    sessionId,
    parsed.data,
  );
  if (!result.ok) return { error: result.error };

  redirect(sessionPath(clientId, sessionId));
}

/**
 * Borra una sesión (y sus notas, por la cascada) y vuelve al detalle del cliente con el aviso
 * "Sesión borrada".
 */
export async function deleteSessionAction(
  clientId: string,
  sessionId: string,
): Promise<DeleteSessionState> {
  const trainer = await requireRole("trainer");
  if (!validIds(clientId, sessionId)) return { error: "notFound" };

  const result = await deleteSession(
    await createClient(),
    trainer.id,
    clientId,
    sessionId,
  );
  if (!result.ok) return { error: result.error };

  redirect(`${clientPath(clientId)}?${sessionDeletedParam}=1`);
}
