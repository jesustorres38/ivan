import { ArrowLeft, Pencil } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { z } from "zod";

import { SessionDetailBody } from "@/components/sessions/session-detail-body";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getSessionFormat } from "@/lib/sessions/format";
import { getSessionDetail, type SessionDetail } from "@/lib/sessions/save";
import { createClient } from "@/lib/supabase/server";
import { clientPath, editSessionPath } from "@/lib/trainer/routes";
import { cn } from "@/lib/utils";

import { deleteSessionAction } from "./actions";
import { DeleteSessionButton } from "./delete-session-button";

/** Lo comparten la página y el título: con cache() se consulta una sola vez por petición. */
const loadSession = cache(
  async (clientId: string, sessionId: string): Promise<SessionDetail> => {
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
    return session;
  },
);

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/clients/[clientId]/sessions/[sessionId]">): Promise<Metadata> {
  const { clientId, sessionId } = await params;
  const [session, t] = await Promise.all([
    loadSession(clientId, sessionId),
    getTranslations("SessionDetail"),
  ]);
  return { title: `${t("title")} · ${session.clientName} · ivanbcn` };
}

/**
 * Detalle de una sesión (diseño: docs/designs/07-detalle-de-sesion): tipo, duración e intensidad,
 * los textos y sus notas. Desde aquí se edita y se borra. Una que no es del entrenador da 404.
 */
export default async function SessionDetailPage({
  params,
}: PageProps<"/[locale]/clients/[clientId]/sessions/[sessionId]">) {
  const { clientId, sessionId } = await params;
  const [session, t, { longDayText }] = await Promise.all([
    loadSession(clientId, sessionId),
    getTranslations("SessionDetail"),
    getSessionFormat(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            href={clientPath(clientId)}
            aria-label={t("back", { name: session.clientName })}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate font-heading text-headline-md tracking-tight">
              <span className="sr-only">
                {t("titleFor", { name: session.clientName })}
              </span>
              <span aria-hidden="true">{session.clientName}</span>
            </h1>
            <p className="text-label-md text-muted-foreground">
              <time dateTime={session.date}>{longDayText(session.date)}</time>
            </p>
          </div>
          <DeleteSessionButton
            noteCount={session.notes.length}
            action={deleteSessionAction.bind(null, clientId, sessionId)}
          />
        </div>
      </header>

      {/* Abajo queda sitio para la barra fija de "Editar sesión" */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-4 pb-28">
        <SessionDetailBody session={session} noteTitle={t("note")} />
      </main>

      <footer className="fixed inset-x-0 bottom-0 border-t border-border bg-background p-4">
        <div className="mx-auto w-full max-w-2xl">
          <Link
            href={editSessionPath(clientId, sessionId)}
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            <Pencil aria-hidden="true" />
            {t("edit")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
