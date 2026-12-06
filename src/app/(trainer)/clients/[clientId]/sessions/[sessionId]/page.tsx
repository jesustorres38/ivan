import { ArrowLeft, MessageSquareText, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { cache, type ReactNode } from "react";
import { z } from "zod";

import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import {
  appTimeZone,
  describeLastSession,
  todayIn,
} from "@/lib/clients/last-session";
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
}: PageProps<"/clients/[clientId]/sessions/[sessionId]">): Promise<Metadata> {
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
}: PageProps<"/clients/[clientId]/sessions/[sessionId]">) {
  const { clientId, sessionId } = await params;
  const [session, t, tType, format] = await Promise.all([
    loadSession(clientId, sessionId),
    getTranslations("SessionDetail"),
    getTranslations("SessionType"),
    getFormatter(),
  ]);

  // La fecha es un día (YYYY-MM-DD): se formatea en UTC para que no cambie de día
  const date = format.dateTime(new Date(`${session.date}T00:00:00Z`), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const day = describeLastSession(session.date, todayIn(appTimeZone));
  const dateText =
    day.kind === "today" || day.kind === "yesterday"
      ? t("relativeDate", { day: day.kind, date })
      : date;

  const texts = (
    [
      ["objective", session.objective],
      ["toImprove", session.toImprove],
      ["wentWell", session.wentWell],
    ] as const
  ).filter(([, value]) => value);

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
              <time dateTime={session.date}>{dateText}</time>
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
        <dl className="grid grid-cols-3 gap-2">
          <Fact label={t("type")}>
            <span className="text-title-md text-primary">
              {tType(session.type)}
            </span>
          </Fact>
          <Fact label={t("duration")}>
            {t("minutes", { minutes: session.durationMin })}
          </Fact>
          <Fact label={t("intensity")}>
            {session.intensity === null
              ? t("intensityNone")
              : t("intensityValue", { value: session.intensity })}
          </Fact>
        </dl>

        {texts.length > 0 ? (
          <dl className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card px-4">
            {texts.map(([field, value]) => (
              <div key={field} className="flex flex-col gap-1 py-3">
                <dt className="text-label-md text-muted-foreground">
                  {t(field)}
                </dt>
                <dd className="whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="rounded-lg border border-border bg-card px-4 py-6 text-center text-muted-foreground">
            {t("noTexts")}
          </p>
        )}

        {session.notes.map((note) => (
          <section
            key={note.id}
            aria-label={t("note")}
            className="flex flex-col gap-2 rounded-lg border border-border bg-muted p-4"
          >
            <h2 className="flex items-center gap-1.5 text-label-md text-primary">
              <MessageSquareText aria-hidden="true" className="size-4" />
              {t("note")}
            </h2>
            <p className="whitespace-pre-line">{note.body}</p>
          </section>
        ))}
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

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3">
      <dt className="text-label-sm text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
