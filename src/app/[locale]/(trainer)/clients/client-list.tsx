"use client";

import { Plus, Search, UserPlus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  clientPath,
  newClientPath,
  newSessionPath,
} from "@/lib/trainer/routes";
import { cn } from "@/lib/utils";

export type ClientListItem = {
  id: string;
  name: string;
  status: "active" | "archived";
  /** Nivel ya traducido. */
  level: string;
  /** "Última: 24 nov", "Sin sesiones"…, ya formateado en el servidor (zona horaria del gimnasio). */
  lastSession: string;
};

type Status = ClientListItem["status"];

/** Sin mayúsculas ni acentos: "lucia" encuentra a "Lucía". */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .trim();
}

/**
 * Buscador, filtro activos/archivados y lista (diseño: docs/designs/04-lista-de-clientes). Un
 * entrenador tiene decenas de clientes, no miles: llegan todos y se filtran aquí, al instante,
 * sin esperar a la red entre clase y clase.
 */
export function ClientList({
  clients,
  heading,
  initialStatus = "active",
}: {
  clients: ClientListItem[];
  /** Filtro al entrar: viene de ?status=archived (p. ej. justo después de archivar). */
  initialStatus?: Status;
  /** Título de la pantalla: en escritorio va a la izquierda del buscador y el filtro. */
  heading?: ReactNode;
}) {
  const t = useTranslations("Clients");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>(initialStatus);
  const searchId = useId();

  if (clients.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {heading}
        <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card px-4 py-10 text-center">
          <h2 className="text-title-md">{t("empty.title")}</h2>
          <p className="max-w-sm text-muted-foreground">
            {t("empty.description")}
          </p>
          <Link
            href={newClientPath}
            className={buttonVariants({ variant: "accent" })}
          >
            <UserPlus aria-hidden="true" />
            {t("newClient")}
          </Link>
        </div>
      </div>
    );
  }

  const search = normalize(query);
  const matching = search
    ? clients.filter((client) => normalize(client.name).includes(search))
    : clients;
  const counts = {
    active: matching.filter((client) => client.status === "active").length,
    archived: matching.filter((client) => client.status === "archived").length,
  };
  const visible = matching.filter((client) => client.status === status);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {heading}
        <div className="relative flex items-center md:ml-auto md:w-72">
          <label htmlFor={searchId} className="sr-only">
            {t("search")}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 size-5 text-outline"
          />
          <Input
            id={searchId}
            type="search"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-11"
          />
        </div>

        <div role="group" aria-label={t("filter")} className="flex gap-2">
          {(["active", "archived"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={status === option}
              onClick={() => {
                setStatus(option);
                // En la URL, para que al volver atrás se vea el mismo filtro
                const url = new URL(window.location.href);
                if (option === "archived")
                  url.searchParams.set("status", "archived");
                else url.searchParams.delete("status");
                window.history.replaceState(null, "", url);
              }}
              className={cn(
                buttonVariants({
                  variant: status === option ? "default" : "outline",
                }),
                "text-label-lg",
              )}
            >
              {t(`status.${option}`, { count: counts[option] })}
            </button>
          ))}
        </div>
      </div>

      {/* Anuncia cuántos hay al buscar, para quien usa lector de pantalla */}
      <p role="status" className="sr-only">
        {search ? t("results", { count: visible.length }) : null}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-4 py-6 text-muted-foreground">
          {search
            ? t("noMatches", { query: query.trim() })
            : t(`noClients.${status}`)}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visible.map((client) => (
            <li
              key={client.id}
              className="relative flex items-center gap-3 rounded-lg border border-border bg-card p-4 hover:bg-muted"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                {/* Toda la tarjeta abre el cliente; "+ Sesión" queda por encima */}
                <Link
                  href={clientPath(client.id)}
                  className="text-title-md font-semibold break-words outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                >
                  {client.name}
                </Link>
                <p className="text-label-sm text-muted-foreground">
                  {client.level} · {client.lastSession}
                </p>
              </div>
              <Link
                href={newSessionPath(client.id)}
                aria-label={t("addSessionFor", { name: client.name })}
                className={cn(buttonVariants(), "relative z-10")}
              >
                <Plus aria-hidden="true" />
                {t("addSession")}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
