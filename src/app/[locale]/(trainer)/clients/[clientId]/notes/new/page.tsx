import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { getNoteClient } from "@/lib/notes/save";
import { createClient } from "@/lib/supabase/server";
import { clientNotesPath } from "@/lib/trainer/routes";

import { createNoteAction } from "../actions";
import { NoteForm } from "../note-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NoteForm");
  return { title: `${t("title.new")} · ivanbcn` };
}

/**
 * Nueva nota general de un cliente. Al guardar o cerrar se vuelve a su pestaña Notas. Un cliente
 * que no existe, es de otro entrenador o está archivado da 404, igual que al registrar sesiones.
 */
export default async function NewNotePage({
  params,
}: PageProps<"/[locale]/clients/[clientId]/notes/new">) {
  const { clientId } = await params;
  if (!z.uuid().safeParse(clientId).success) notFound();

  const trainer = await requireRole("trainer");
  const client = await getNoteClient(
    await createClient(),
    trainer.id,
    clientId,
  );
  if (!client || client.status !== "active") notFound();

  return (
    <NoteForm
      mode="new"
      clientName={client.name}
      defaultValues={{ body: "" }}
      closeHref={clientNotesPath(clientId)}
      action={createNoteAction.bind(null, clientId)}
    />
  );
}
