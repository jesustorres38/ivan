import { Settings, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { BrandMark } from "@/components/brand/brand-mark";
import { InstallNotice } from "@/components/pwa/install-notice";
import { SavedNotice } from "@/components/saved-notice";
import { buttonVariants } from "@/components/ui/button";
import { settingsPath } from "@/lib/auth/routes";
import { requireRole } from "@/lib/auth/session";
import {
  appTimeZone,
  describeLastSession,
  todayIn,
} from "@/lib/clients/last-session";
import { listClients } from "@/lib/clients/list";
import { createClient } from "@/lib/supabase/server";
import {
  clientDeletedParam,
  newClientPath,
  sessionSavedParam,
} from "@/lib/trainer/routes";
import { cn } from "@/lib/utils";

import { ClientList, type ClientListItem } from "./client-list";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Clients");
  return { title: `${t("title")} · ivanbcn` };
}

/**
 * Lista de clientes, la pantalla de inicio del entrenador (diseño: docs/designs/04-lista-de-clientes).
 * El layout de (trainer) ya exige el rol; aquí se vuelve a pedir para saber qué entrenador es.
 */
export default async function ClientsPage({
  searchParams,
}: PageProps<"/[locale]/clients">) {
  const trainer = await requireRole("trainer");
  const [t, tLevel, format, locale, clients] = await Promise.all([
    getTranslations("Clients"),
    getTranslations("ClientLevel"),
    getFormatter(),
    getLocale(),
    listClients(await createClient(), trainer.id),
  ]);

  const query = await searchParams;
  const status = query.status;
  // Al volver de registrar una sesión: el id llega en la URL, el nombre se toma de la lista
  const savedFor = clients.find(
    (client) => client.id === query[sessionSavedParam],
  );
  const today = todayIn(appTimeZone);
  function lastSessionText(date: string | null) {
    const last = describeLastSession(date, today);
    switch (last.kind) {
      case "none":
        return t("lastSession.none");
      case "today":
      case "yesterday":
        return t("lastSession.on", { when: t(`lastSession.${last.kind}`) });
      case "date":
        return t("lastSession.on", {
          when: format.dateTime(last.date, last.withYear ? "day" : "dayNoYear"),
        });
    }
  }

  // Orden alfabético del idioma: "Álvaro" va con la A, no al final
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  const items: ClientListItem[] = clients
    .toSorted((a, b) => collator.compare(a.name, b.name))
    .map((client) => ({
      id: client.id,
      name: client.name,
      status: client.status,
      level: tLevel(client.level),
      lastSession: lastSessionText(client.lastSessionDate),
    }));

  const settingsLink = (
    <Link
      href={settingsPath}
      aria-label={t("settings")}
      className={buttonVariants({ variant: "outline", size: "icon" })}
    >
      <Settings aria-hidden="true" className="size-5" />
    </Link>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <BrandMark />
            {/* En el móvil, el título va en la cabecera; en escritorio, encima de la lista */}
            <h1 className="font-heading text-headline-md tracking-tight md:hidden">
              {t("title")}
            </h1>
            <span className="hidden font-heading text-headline-md tracking-tight uppercase md:inline">
              ivanbcn
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={newClientPath}
              className={cn(
                buttonVariants({ variant: "accent" }),
                "hidden md:inline-flex",
              )}
            >
              <UserPlus aria-hidden="true" />
              {t("newClient")}
            </Link>
            {settingsLink}
          </div>
        </div>
      </header>

      {/* Abajo queda sitio para la barra fija de "Nuevo cliente" del móvil */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 pt-4 pb-28 md:pt-6 md:pb-6">
        {savedFor ? (
          <SavedNotice
            param={sessionSavedParam}
            message={t("sessionSaved.message", { name: savedFor.name })}
          />
        ) : null}
        {query[clientDeletedParam] !== undefined ? (
          <SavedNotice
            param={clientDeletedParam}
            message={t("clientDeleted")}
          />
        ) : null}
        <ClientList
          clients={items}
          initialStatus={status === "archived" ? "archived" : "active"}
          heading={
            <h1 className="hidden font-heading text-headline-lg tracking-tight md:block">
              {t("title")}
            </h1>
          }
        />
        {/* Al final: solo se pinta en el navegador y arriba empujaría el contenido (CLS) */}
        <InstallNotice />
      </main>

      {items.length > 0 ? (
        <footer className="fixed inset-x-0 bottom-0 border-t border-border bg-background p-4 md:hidden">
          <Link
            href={newClientPath}
            className={cn(
              buttonVariants({ variant: "accent", size: "lg" }),
              "w-full",
            )}
          >
            <UserPlus aria-hidden="true" />
            {t("newClient")}
          </Link>
        </footer>
      ) : null}
    </div>
  );
}
