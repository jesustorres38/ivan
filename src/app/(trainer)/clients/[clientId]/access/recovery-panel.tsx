"use client";

import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { ShareLink } from "@/components/access-links/share-link";
import { Button } from "@/components/ui/button";

import type { RecoveryState } from "./actions";

const initialState: RecoveryState = {};

/**
 * Botón para generar el enlace de recuperación de un cliente con cuenta y, al generarlo, el enlace
 * con Copiar y WhatsApp. Como el de la invitación, solo se ve esta vez.
 */
export function RecoveryPanel({
  clientName,
  hasPending,
  action,
}: {
  clientName: string;
  /** Si ya tiene un enlace de recuperación sin usar: el botón genera otro. */
  hasPending: boolean;
  action: () => Promise<RecoveryState>;
}) {
  const t = useTranslations("ClientAccess");
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <div className="flex flex-col gap-3">
      <form action={formAction}>
        <Button
          type="submit"
          variant="outline"
          size="lg"
          className="w-full"
          disabled={isPending}
        >
          <KeyRound aria-hidden="true" className="size-5" />
          {isPending
            ? t("generating")
            : t(
                hasPending || state.link
                  ? "regenerateRecovery"
                  : "generateRecovery",
              )}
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
          title={t("recoveryLinkTitle", { name: clientName })}
          expiry={t("recoveryExpiry")}
        />
      ) : null}
    </div>
  );
}
