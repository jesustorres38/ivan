import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { appTimeZone, todayIn } from "@/lib/clients/last-session";
import { getSessionDetail } from "@/lib/sessions/save";
import { durationChoice, type SessionFormValues } from "@/lib/sessions/schema";
import { createClient } from "@/lib/supabase/server";
import { sessionPath } from "@/lib/trainer/routes";

import { SessionForm } from "../../session-form";
import { updateSessionAction } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SessionForm");
  return { title: `${t("editTitle")} · ivanbcn` };
}

/**
 * Editar una sesión: el mismo formulario que al registrarla, con sus datos y su nota puestos y
 * sin borrador local. Al guardar o cerrar se vuelve a su detalle. Una que no es del entrenador da
 * 404.
 */
export default async function EditSessionPage({
  params,
}: PageProps<"/[locale]/clients/[clientId]/sessions/[sessionId]/edit">) {
  const { clientId, sessionId } = await params;
  if (
    !z.uuid().safeParse(clientId).success ||
    !z.uuid().safeParse(sessionId).success
  )
    notFound();

  const trainer = await requireRole("trainer");
  const session = await getSessionDetail(
    await createClient(),
    trainer.id,
    clientId,
    sessionId,
  );
  if (!session) notFound();

  const defaultValues: SessionFormValues = {
    date: session.date,
    ...durationChoice(session.durationMin),
    type: session.type,
    intensity:
      session.intensity === null
        ? ""
        : (String(session.intensity) as SessionFormValues["intensity"]),
    objective: session.objective ?? "",
    toImprove: session.toImprove ?? "",
    wentWell: session.wentWell ?? "",
    // El formulario muestra la primera nota de la sesión (solo se crea una desde aquí)
    addNote: session.notes.length > 0,
    note: session.notes[0]?.body ?? "",
  };

  return (
    // Con cacheComponents, al volver a esta página se reutiliza el formulario de la vez anterior,
    // con lo que se escribió entonces: si la sesión o su nota han cambiado, la key lo monta de nuevo
    <SessionForm
      key={JSON.stringify(defaultValues)}
      mode="edit"
      clientName={session.clientName}
      today={todayIn(appTimeZone)}
      lastDurationMin={null}
      closeHref={sessionPath(clientId, sessionId)}
      action={updateSessionAction.bind(null, clientId, sessionId)}
      defaultValues={defaultValues}
    />
  );
}
