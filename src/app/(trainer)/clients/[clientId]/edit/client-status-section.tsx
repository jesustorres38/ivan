"use client";

import { Archive, ArchiveRestore } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import type { ClientStatus } from "@/lib/clients/save";

import type { ClientStatusState } from "../../actions";

type Props = {
  status: ClientStatus;
  /** Cambia al estado contrario: archiva un activo o reactiva un archivado. */
  action: () => Promise<ClientStatusState>;
};

const initialState: ClientStatusState = {};

/** "Archivar cliente" / "Reactivar cliente" (diseño: docs/designs/09-crear-editar-cliente). */
export function ClientStatusSection({ status, action }: Props) {
  const t = useTranslations("ClientStatus");
  const [state, formAction, isPending] = useActionState(action, initialState);
  const next = status === "active" ? "archive" : "reactivate";

  return (
    <section
      aria-labelledby="client-status-title"
      className="flex flex-col gap-3 rounded-lg border border-border bg-muted p-4"
    >
      <form action={formAction} className="flex items-center gap-3">
        <div className="flex flex-1 flex-col gap-0.5">
          <h2 id="client-status-title" className="text-title-md">
            {t(`${next}.title`)}
          </h2>
          <p
            id="client-status-description"
            className="text-label-sm text-muted-foreground"
          >
            {t(`${next}.description`)}
          </p>
        </div>
        <Button
          type="submit"
          variant="outline"
          className={next === "archive" ? "text-destructive" : "text-primary"}
          disabled={isPending}
          aria-describedby="client-status-description"
        >
          {next === "archive" ? (
            <Archive aria-hidden="true" />
          ) : (
            <ArchiveRestore aria-hidden="true" />
          )}
          {isPending ? t("saving") : t(`${next}.button`)}
        </Button>
      </form>
      {state.error ? (
        <p role="alert" className="text-label-md text-destructive">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
    </section>
  );
}
