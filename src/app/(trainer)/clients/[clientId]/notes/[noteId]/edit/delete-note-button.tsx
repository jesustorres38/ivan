"use client";

import { useTranslations } from "next-intl";

import {
  ConfirmDeleteButton,
  type DeleteState,
} from "@/components/confirm-delete-button";

/** Papelera de editar nota: pide confirmación antes de borrarla. */
export function DeleteNoteButton({
  action,
}: {
  action: () => Promise<DeleteState>;
}) {
  const t = useTranslations("NoteForm.delete");

  return (
    <ConfirmDeleteButton
      action={action}
      texts={{
        open: t("open"),
        title: t("title"),
        description: t("description"),
        cancel: t("cancel"),
        confirm: t("confirm"),
        deleting: t("deleting"),
        errors: {
          notFound: t("errors.notFound"),
          unexpected: t("errors.unexpected"),
        },
      }}
    />
  );
}
