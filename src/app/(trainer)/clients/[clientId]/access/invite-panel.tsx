"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { ShareLink } from "@/components/access-links/share-link";
import { Button } from "@/components/ui/button";

import type { InviteState } from "./actions";

const initialState: InviteState = {};

/**
 * Botón para generar la invitación y, al generarla, el enlace con Copiar y WhatsApp. Solo se ve
 * esta vez: si se pierde, se genera otro y el anterior deja de valer.
 */
export function InvitePanel({
  clientName,
  hasPrevious,
  action,
}: {
  clientName: string;
  /** Si ya tenía una invitación (pendiente o caducada): el botón genera otra. */
  hasPrevious: boolean;
  action: () => Promise<InviteState>;
}) {
  const t = useTranslations("ClientAccess");
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <div className="flex flex-col gap-3">
      <form action={formAction}>
        <Button
          type="submit"
          variant={hasPrevious || state.link ? "outline" : "default"}
          size="lg"
          className="w-full"
          disabled={isPending}
        >
          {isPending
            ? t("generating")
            : t(hasPrevious || state.link ? "regenerate" : "generate")}
        </Button>
      </form>
      {state.error ? (
        <p role="alert" className="text-label-md text-destructive">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
      {state.link ? (
        <ShareLink
          url={state.link.url}
          message={state.link.message}
          title={t("linkTitle", { name: clientName })}
          expiry={t("expiry")}
        />
      ) : null}
    </div>
  );
}
