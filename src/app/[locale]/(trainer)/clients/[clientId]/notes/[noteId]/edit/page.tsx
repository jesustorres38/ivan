import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { getGeneralNote } from "@/lib/notes/save";
import { createClient } from "@/lib/supabase/server";
import { clientNotesPath } from "@/lib/trainer/routes";

import { deleteNoteAction, updateNoteAction } from "../../actions";
import { NoteForm } from "../../note-form";

import { DeleteNoteButton } from "./delete-note-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NoteForm");
  return { title: `${t("title.edit")} · ivanbcn` };
}

/**
 * Editar una nota general, con la papelera para borrarla. Al guardar, borrar o cerrar se vuelve
 * a la pestaña Notas del cliente. La nota de una sesión se edita con su sesión: aquí da 404, igual
 * que una que no es del entrenador.
 */
export default async function EditNotePage({
  params,
}: PageProps<"/[locale]/clients/[clientId]/notes/[noteId]/edit">) {
  const { clientId, noteId } = await params;
  if (
    !z.uuid().safeParse(clientId).success ||
    !z.uuid().safeParse(noteId).success
  )
    notFound();

  const trainer = await requireRole("trainer");
  const note = await getGeneralNote(
    await createClient(),
    trainer.id,
    clientId,
    noteId,
  );
  if (!note) notFound();

  return (
    // Con cacheComponents, al volver a esta página se reutiliza el formulario de la vez anterior,
    // con lo que se escribió entonces: si la nota ha cambiado, la key lo monta de nuevo
    <NoteForm
      key={note.updatedAt}
      mode="edit"
      clientName={note.clientName}
      defaultValues={{ body: note.body }}
      closeHref={clientNotesPath(clientId)}
      action={updateNoteAction.bind(null, clientId, noteId)}
      deleteButton={
        <DeleteNoteButton
          action={deleteNoteAction.bind(null, clientId, noteId)}
        />
      }
    />
  );
}
