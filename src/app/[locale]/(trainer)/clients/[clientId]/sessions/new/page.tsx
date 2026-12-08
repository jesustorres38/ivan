import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { appTimeZone, todayIn } from "@/lib/clients/last-session";
import { sessionDraftKey } from "@/lib/sessions/draft";
import { getNewSessionContext } from "@/lib/sessions/save";
import { DEFAULT_DURATION_MIN, durationChoice } from "@/lib/sessions/schema";
import { createClient } from "@/lib/supabase/server";
import { clientPath, clientsPath } from "@/lib/trainer/routes";

import { createSessionAction } from "./actions";
import { SessionForm } from "../session-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SessionForm");
  return { title: `${t("title")} · ivanbcn` };
}

/**
 * Nueva sesión de un cliente, con la fecha de hoy y la duración de su última sesión ya puestas.
 * Un cliente que no existe, es de otro entrenador o está archivado da 404.
 */
export default async function NewSessionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/clients/[clientId]/sessions/new">) {
  const [{ clientId }, { from }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(clientId).success) notFound();

  const trainer = await requireRole("trainer");
  const client = await getNewSessionContext(
    await createClient(),
    trainer.id,
    clientId,
  );
  if (!client || client.status !== "active") notFound();

  const origin = from === "detail" ? "detail" : "list";
  const today = todayIn(appTimeZone);

  return (
    <SessionForm
      clientName={client.name}
      today={today}
      lastDurationMin={client.lastDurationMin}
      mode="new"
      draft={{
        key: sessionDraftKey(trainer.id, clientId),
        base: client.newestSessionId,
      }}
      closeHref={origin === "detail" ? clientPath(clientId) : clientsPath}
      action={createSessionAction.bind(null, clientId, origin)}
      defaultValues={{
        date: today,
        ...durationChoice(client.lastDurationMin ?? DEFAULT_DURATION_MIN),
        type: "",
        intensity: "",
        objective: "",
        toImprove: "",
        wentWell: "",
        addNote: false,
        note: "",
      }}
    />
  );
}
