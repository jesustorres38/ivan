"use server";

import { redirectTo } from "@/i18n/redirect";
import { z } from "zod";

import type { DeleteState } from "@/components/confirm-delete-button";
import { requireRole } from "@/lib/auth/session";
import { createNote, deleteNote, updateNote } from "@/lib/notes/save";
import { noteSchema, type NoteFieldError } from "@/lib/notes/schema";
import { createClient } from "@/lib/supabase/server";
import { clientNotesPath, noteDeletedParam } from "@/lib/trainer/routes";

export type NoteFormState = {
  fieldErrors?: { body?: NoteFieldError };
  error?: "notFound" | "unexpected";
};

/** Los argumentos enlazados llegan del navegador. */
function validIds(...ids: string[]) {
  return ids.every((id) => z.uuid().safeParse(id).success);
}

function parseNote(formData: FormData) {
  const parsed = noteSchema.safeParse({ body: formData.get("body") ?? "" });
  if (parsed.success) return { data: parsed.data };
  return {
    fieldErrors: {
      body: parsed.error.issues[0].message as NoteFieldError,
    },
  };
}

/** Crea una nota general y vuelve a la pestaña Notas del cliente, donde sale la primera. */
export async function createNoteAction(
  clientId: string,
  _prev: NoteFormState,
  formData: FormData,
): Promise<NoteFormState> {
  const trainer = await requireRole("trainer");
  if (!validIds(clientId)) return { error: "notFound" };

  const note = parseNote(formData);
  if (!note.data) return { fieldErrors: note.fieldErrors };

  const result = await createNote(
    await createClient(),
    trainer.id,
    clientId,
    note.data,
  );
  if (!result.ok) return { error: result.error };

  return redirectTo(clientNotesPath(clientId));
}

/** Guarda los cambios de una nota general y vuelve a la pestaña Notas. */
export async function updateNoteAction(
  clientId: string,
  noteId: string,
  _prev: NoteFormState,
  formData: FormData,
): Promise<NoteFormState> {
  const trainer = await requireRole("trainer");
  if (!validIds(clientId, noteId)) return { error: "notFound" };

  const note = parseNote(formData);
  if (!note.data) return { fieldErrors: note.fieldErrors };

  const result = await updateNote(
    await createClient(),
    trainer.id,
    clientId,
    noteId,
    note.data,
  );
  if (!result.ok) return { error: result.error };

  return redirectTo(clientNotesPath(clientId));
}

/** Borra una nota general y vuelve a la pestaña Notas con el aviso "Nota borrada". */
export async function deleteNoteAction(
  clientId: string,
  noteId: string,
): Promise<DeleteState> {
  const trainer = await requireRole("trainer");
  if (!validIds(clientId, noteId)) return { error: "notFound" };

  const result = await deleteNote(
    await createClient(),
    trainer.id,
    clientId,
    noteId,
  );
  if (!result.ok) return { error: result.error };

  return redirectTo(`${clientNotesPath(clientId)}&${noteDeletedParam}=1`);
}
