import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  CircleMinus,
  Clock,
  Pencil,
  Plus,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { cache, type ReactNode } from "react";
import { z } from "zod";

import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import {
  getClientDetail,
  SESSIONS_PAGE_SIZE,
  sessionLimit,
  type ClientAccess,
  type ClientDetail,
} from "@/lib/clients/detail";
import {
  appTimeZone,
  describeLastSession,
  todayIn,
} from "@/lib/clients/last-session";
import { createClient } from "@/lib/supabase/server";
import {
  clientHistoryPath,
  clientsPath,
  editClientPath,
  editNotePath,
  newNotePath,
  newSessionPath,
  noteDeletedParam,
  sessionDeletedParam,
  sessionPath,
} from "@/lib/trainer/routes";
import { cn } from "@/lib/utils";

import { SavedNotice } from "../saved-notice";

import { ClientDetailTabs } from "./client-detail-tabs";
import { FocusOnHash } from "./focus-on-hash";

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/clients/[clientId]">): Promise<Metadata> {
  const [{ clientId }, { sessions }] = await Promise.all([
    params,
    searchParams,
  ]);
  const client = await loadClient(clientId, sessionLimit(sessions));
  return { title: `${client.name} · ivanbcn` };
}

/** Lo comparten la página y el título: con cache() se consulta una sola vez por petición. */
const loadClient = cache(
  async (clientId: string, limit: number): Promise<ClientDetail> => {
    if (!z.uuid().safeParse(clientId).success) notFound();
    const trainer = await requireRole("trainer");
    const client = await getClientDetail(
      await createClient(),
      trainer.id,
      clientId,
      { sessionLimit: limit },
    );
    if (!client) notFound();
    return client;
  },
);

const accessBadge = {
  active: {
    icon: CircleCheck,
    className: "bg-success-container text-on-success-container",
  },
  pending: { icon: Clock, className: "bg-surface-container-high text-primary" },
  expired: {
    icon: CircleAlert,
    className: "bg-destructive/10 text-destructive",
  },
  none: { icon: CircleMinus, className: "bg-muted text-muted-foreground" },
} satisfies Record<ClientAccess, unknown>;

/**
 * Detalle del cliente (diseño: docs/designs/05-detalle-del-cliente): perfil arriba (a la izquierda
 * en escritorio) y pestañas Historial y Notas. Uno que no existe o es de otro entrenador da 404.
 */
export default async function ClientDetailPage({
  params,
  searchParams,
}: PageProps<"/clients/[clientId]">) {
  const [{ clientId }, query] = await Promise.all([params, searchParams]);
  const { tab, sessions } = query;
  // Aviso al volver de borrar una sesión o una nota
  const deleted =
    query[sessionDeletedParam] !== undefined
      ? { param: sessionDeletedParam, message: "sessionDeleted" as const }
      : query[noteDeletedParam] !== undefined
        ? { param: noteDeletedParam, message: "noteDeleted" as const }
        : null;
  const limit = sessionLimit(sessions);
  const [client, t, tLevel, tType, format] = await Promise.all([
    loadClient(clientId, limit),
    getTranslations("ClientDetail"),
    getTranslations("ClientLevel"),
    getTranslations("SessionType"),
    getFormatter(),
  ]);

  const today = todayIn(appTimeZone);
  // Las fechas son días (YYYY-MM-DD): se formatean en UTC para que no cambien de día
  function shortDate(date: string) {
    return format.dateTime(new Date(`${date}T00:00:00Z`), {
      day: "numeric",
      month: "short",
      year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
      timeZone: "UTC",
    });
  }
  /** "Hoy", "Ayer" o la fecha corta. */
  function dayText(date: string) {
    const day = describeLastSession(date, today);
    return day.kind === "today" || day.kind === "yesterday"
      ? t(day.kind)
      : shortDate(date);
  }

  const isActive = client.status === "active";
  const access = accessBadge[client.access];
  const AccessIcon = access.icon;
  const remaining = client.sessionCount - client.sessions.length;

  const history =
    client.sessions.length === 0 ? (
      <EmptyState>{t("empty.history")}</EmptyState>
    ) : (
      <div className="flex flex-col gap-3">
        <FocusOnHash key={limit} />
        <ul className="flex flex-col gap-3">
          {client.sessions.map((session, index) => (
            <li
              key={session.id}
              // Ancla de "Ver más": el foco llega aquí (ver FocusOnHash)
              id={`session-${index + 1}`}
              tabIndex={-1}
              className="scroll-mt-4 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {/* Toda la tarjeta abre el detalle de la sesión */}
              <Link
                href={sessionPath(client.id, session.id)}
                className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-label-md text-primary">
                    {[
                      tType(session.type),
                      t("session.duration", { minutes: session.durationMin }),
                      session.intensity === null
                        ? null
                        : t("session.intensity", { value: session.intensity }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <time
                    dateTime={session.date}
                    className="shrink-0 text-label-md text-muted-foreground"
                  >
                    {dayText(session.date)}
                  </time>
                </div>
                {session.summary ? <p>{session.summary}</p> : null}
              </Link>
            </li>
          ))}
        </ul>
        {remaining > 0 ? (
          <div className="flex flex-col items-center gap-2 pt-1">
            <p className="text-label-sm text-muted-foreground">
              {t("showingLatest", {
                shown: client.sessions.length,
                count: client.sessionCount,
              })}
            </p>
            {/* Un enlace: funciona sin JavaScript y "atrás" vuelve a la página anterior */}
            <Link
              href={`${clientHistoryPath(client.id, limit + SESSIONS_PAGE_SIZE)}#session-${client.sessions.length + 1}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "w-full md:w-auto",
              )}
            >
              {t("showMore", {
                count: Math.min(remaining, SESSIONS_PAGE_SIZE),
              })}
            </Link>
          </div>
        ) : null}
      </div>
    );

  const notes = (
    <div className="flex flex-col gap-3">
      {isActive ? (
        <Link
          href={newNotePath(client.id)}
          className={cn(buttonVariants({ variant: "outline" }), "self-end")}
        >
          <Plus aria-hidden="true" />
          {t("addNote")}
        </Link>
      ) : null}
      {client.notes.length === 0 ? (
        <EmptyState>{t("empty.notes")}</EmptyState>
      ) : (
        // Las más nuevas primero. Una nota general se edita tocándola; la de una sesión, con su
        // sesión: la tarjeta lleva a su detalle
        <ul className="flex flex-col gap-3">
          {client.notes.map((note) => {
            const day = todayIn(appTimeZone, new Date(note.createdAt));
            return (
              <li key={note.id}>
                <Link
                  href={
                    note.sessionId
                      ? sessionPath(client.id, note.sessionId)
                      : editNotePath(client.id, note.id)
                  }
                  className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    {note.sessionDate ? (
                      <p className="text-label-md text-primary">
                        {t("noteFromSession", {
                          date: shortDate(note.sessionDate),
                        })}
                      </p>
                    ) : null}
                    <time
                      dateTime={day}
                      className="ml-auto shrink-0 text-label-md text-muted-foreground"
                    >
                      {dayText(day)}
                    </time>
                  </div>
                  <p className="whitespace-pre-line">{note.body}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3">
          <Link
            href={clientsPath}
            aria-label={t("back")}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate font-heading text-headline-md tracking-tight">
            {client.name}
          </h1>
          {/* En el móvil, solo el lápiz; en escritorio, el texto y el botón de sesión */}
          <Link
            href={editClientPath(client.id)}
            aria-label={t("edit")}
            className={cn(
              buttonVariants({ variant: "outline", size: "icon" }),
              "md:hidden",
            )}
          >
            <Pencil aria-hidden="true" className="size-5" />
          </Link>
          <Link
            href={editClientPath(client.id)}
            className={cn(
              buttonVariants({ variant: "outline" }),
              "hidden md:inline-flex",
            )}
          >
            <Pencil aria-hidden="true" />
            {t("edit")}
          </Link>
          {isActive ? (
            <Link
              href={newSessionPath(client.id, "detail")}
              aria-label={t("addSessionLabel")}
              className={cn(buttonVariants(), "hidden md:inline-flex")}
            >
              <Plus aria-hidden="true" />
              {t("addSession")}
            </Link>
          ) : null}
        </div>
      </header>

      {/* Abajo queda sitio para la barra fija de "Sesión" del móvil */}
      <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-4 px-4 pt-4 pb-28 md:grid-cols-[20rem_1fr] md:gap-6 md:pt-6 md:pb-6">
        {deleted ? (
          <div className="md:col-span-2">
            <SavedNotice message={t(deleted.message)} param={deleted.param} />
          </div>
        ) : null}

        <section
          aria-label={client.name}
          className="flex flex-col gap-4 self-start rounded-lg border border-border bg-card p-4"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="rounded-sm border border-border bg-muted px-2 py-0.5 text-label-md">
              {tLevel(client.level)}
            </span>
            {isActive ? null : (
              <span className="rounded-sm bg-surface-container-high px-2 py-0.5 text-label-md">
                {t("archived")}
              </span>
            )}
            <span className="text-label-md text-muted-foreground md:ml-auto">
              {t("startDate", {
                date: format.dateTime(
                  new Date(`${client.startDate}T00:00:00Z`),
                  {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  },
                ),
              })}
            </span>
          </div>

          {client.goal ? (
            <div className="flex flex-col gap-1">
              <h2 className="text-label-sm text-muted-foreground">
                {t("goal")}
              </h2>
              <p className="whitespace-pre-line">{client.goal}</p>
            </div>
          ) : null}

          {/* La gestión del enlace de acceso llega con la fase 4 (#58, #59) */}
          <div className="border-t border-border pt-3">
            <p
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label-md",
                access.className,
              )}
            >
              <AccessIcon aria-hidden="true" className="size-4" />
              <span className="sr-only">{t("access.label")}: </span>
              {t(`access.${client.access}`)}
            </p>
          </div>
        </section>

        <ClientDetailTabs
          initialTab={tab === "notes" ? "notes" : "history"}
          sessionCount={client.sessionCount}
          noteCount={client.notes.length}
          history={history}
          notes={notes}
        />
      </main>

      {isActive ? (
        <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background p-4 md:hidden">
          <Link
            href={newSessionPath(client.id, "detail")}
            aria-label={t("addSessionLabel")}
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            <Plus aria-hidden="true" />
            {t("addSession")}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-border bg-card px-4 py-10 text-center text-muted-foreground">
      {children}
    </p>
  );
}
