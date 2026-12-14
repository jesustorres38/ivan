import { MessageSquareText, Settings } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand/brand-mark";
import { FocusOnHash } from "@/components/focus-on-hash";
import { InstallNotice } from "@/components/pwa/install-notice";
import { buttonVariants } from "@/components/ui/button";
import { firstName } from "@/lib/access-links/share";
import { settingsPath } from "@/lib/auth/routes";
import { requireRole } from "@/lib/auth/session";
import {
  allNotesParam,
  clientHomePathWith,
  clientSessionPath,
} from "@/lib/client/routes";
import { SESSIONS_PAGE_SIZE, sessionLimit } from "@/lib/clients/detail";
import { getClientHome, RECENT_NOTES } from "@/lib/clients/home";
import { getSessionFormat } from "@/lib/sessions/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ClientHome");
  return { title: `${t("title")} · ivanbcn` };
}

/**
 * Inicio del cliente (diseño: docs/designs/11-inicio-del-cliente): las notas recientes de su
 * entrenador y su historial de sesiones, en solo lectura: no hay nada que crear ni editar. Cada
 * sesión abre su detalle.
 */
export default async function ClientHomePage({
  searchParams,
}: PageProps<"/[locale]/home">) {
  const query = await searchParams;
  const limit = sessionLimit(query.sessions);
  const allNotes = query[allNotesParam] === "all";

  const profile = await requireRole("client");
  const [home, t, { shortDate, dayText, dayOf, sessionMeta }] =
    await Promise.all([
      getClientHome(await createClient(), profile.id, {
        sessionLimit: limit,
        allNotes,
      }),
      getTranslations("ClientHome"),
      getSessionFormat(),
    ]);

  const header = (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
        <BrandMark />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate font-heading text-headline-md tracking-tight">
            {t("greeting", {
              name: firstName(home?.name ?? profile.displayName),
            })}
          </h1>
          {home ? (
            <p className="truncate text-label-sm text-muted-foreground">
              {t("trainer", { name: home.trainerName })}
            </p>
          ) : null}
        </div>
        <Link
          href={settingsPath}
          aria-label={t("settings")}
          className={buttonVariants({ variant: "outline", size: "icon" })}
        >
          <Settings aria-hidden="true" className="size-5" />
        </Link>
      </div>
    </header>
  );

  if (!home) {
    return (
      <div className="flex min-h-dvh flex-col">
        {header}
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
          <EmptyState>{t("notLinked")}</EmptyState>
        </main>
      </div>
    );
  }

  const remaining = home.sessionCount - home.sessions.length;

  return (
    <div className="flex min-h-dvh flex-col">
      {header}

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-6">
        <section aria-labelledby="notes-title" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="notes-title"
              className="font-heading text-headline-md tracking-tight"
            >
              {t("notes.title")}
            </h2>
            {home.notes.length > 0 && !allNotes ? (
              <span className="text-label-md text-destructive">
                {t("notes.recent")}
              </span>
            ) : null}
          </div>

          {home.notes.length === 0 ? (
            <EmptyState>{t("notes.empty")}</EmptyState>
          ) : (
            <ul className="flex flex-col gap-3">
              {home.notes.map((note, index) => {
                const day = dayOf(note.createdAt);
                // La más reciente, destacada
                const latest = index === 0;
                return (
                  <li
                    key={note.id}
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border bg-card p-4",
                      latest ? "border-primary" : "border-border",
                    )}
                  >
                    <p
                      className={cn(
                        "flex flex-wrap items-center gap-x-1 text-label-md",
                        latest ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {latest ? (
                        <MessageSquareText
                          aria-hidden="true"
                          className="size-4"
                        />
                      ) : null}
                      <span>
                        {t.rich("notes.author", {
                          trainer: home.trainerName,
                          day: dayText(day),
                          time: (chunks) => (
                            <time dateTime={day}>{chunks}</time>
                          ),
                        })}
                      </span>
                      {note.sessionId && note.sessionDate ? (
                        <span>
                          {" · "}
                          {/* La nota de una sesión lleva a su detalle */}
                          <Link
                            href={clientSessionPath(note.sessionId)}
                            className="underline underline-offset-2 hover:text-foreground"
                          >
                            {t("notes.fromSession", {
                              date: shortDate(note.sessionDate),
                            })}
                          </Link>
                        </span>
                      ) : null}
                    </p>
                    <p className="whitespace-pre-line">{note.body}</p>
                  </li>
                );
              })}
            </ul>
          )}

          {home.noteCount > RECENT_NOTES ? (
            <Link
              href={clientHomePathWith({
                allNotes: !allNotes,
                sessions: limit > SESSIONS_PAGE_SIZE ? limit : undefined,
              })}
              className={cn(buttonVariants({ variant: "outline" }), "w-full")}
            >
              {allNotes
                ? t("notes.showRecent")
                : t("notes.showAll", { count: home.noteCount })}
            </Link>
          ) : null}
        </section>

        <section
          aria-labelledby="history-title"
          className="flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="history-title"
              className="font-heading text-headline-md tracking-tight"
            >
              {t("history.title")}
            </h2>
            {home.sessionCount > 0 ? (
              <span className="text-label-md text-muted-foreground">
                {t("history.count", { count: home.sessionCount })}
              </span>
            ) : null}
          </div>

          {home.sessions.length === 0 ? (
            <EmptyState>{t("history.empty")}</EmptyState>
          ) : (
            <>
              <FocusOnHash key={limit} />
              <ul className="flex flex-col gap-3">
                {home.sessions.map((session, index) => (
                  <li
                    key={session.id}
                    // Ancla de "Ver más": el foco llega aquí (ver FocusOnHash)
                    id={`session-${index + 1}`}
                    tabIndex={-1}
                    className="scroll-mt-4 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {/* Toda la tarjeta abre el detalle de la sesión */}
                    <Link
                      href={clientSessionPath(session.id)}
                      className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-label-md text-primary">
                          {sessionMeta(session)}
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
                    {t("history.showingLatest", {
                      shown: home.sessions.length,
                      count: home.sessionCount,
                    })}
                  </p>
                  {/* Un enlace: funciona sin JavaScript y "atrás" vuelve a la página anterior */}
                  <Link
                    href={`${clientHomePathWith({ allNotes, sessions: limit + SESSIONS_PAGE_SIZE })}#session-${home.sessions.length + 1}`}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "w-full",
                    )}
                  >
                    {t("history.showMore", {
                      count: Math.min(remaining, SESSIONS_PAGE_SIZE),
                    })}
                  </Link>
                </div>
              ) : null}
            </>
          )}
        </section>
        {/* Al final: solo se pinta en el navegador y arriba empujaría el contenido (CLS) */}
        <InstallNotice />
      </main>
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
