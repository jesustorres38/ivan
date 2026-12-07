"use client";

import { useTranslations } from "next-intl";

import {
  ConfirmDeleteButton,
  type DeleteState,
} from "@/components/confirm-delete-button";

/** "Anular invitación": pide confirmación y deja sin valor el enlace pendiente. */
export function RevokeInviteButton({
  action,
}: {
  action: () => Promise<DeleteState>;
}) {
  const t = useTranslations("ClientAccess.revoke");

  return (
    <ConfirmDeleteButton
      variant="button"
      action={action}
      texts={{
        open: t("open"),
        title: t("title"),
        description: t("description"),
        cancel: t("cancel"),
        confirm: t("confirm"),
        deleting: t("revoking"),
        errors: {
          notFound: t("errors.notFound"),
          unexpected: t("errors.unexpected"),
        },
      }}
    />
  );
}
