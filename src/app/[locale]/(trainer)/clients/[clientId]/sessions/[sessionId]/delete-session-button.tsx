"use client";

import { useTranslations } from "next-intl";

import {
  ConfirmDeleteButton,
  type DeleteState,
} from "@/components/confirm-delete-button";

type Props = {
  /** Notas de la sesión: se borran con ella y el aviso lo dice. */
  noteCount: number;
  action: () => Promise<DeleteState>;
};

/** Papelera del detalle de sesión: pide confirmación antes de borrar (diseño: 07-detalle-de-sesion). */
export function DeleteSessionButton({ noteCount, action }: Props) {
  const t = useTranslations("SessionDetail.delete");

  return (
    <ConfirmDeleteButton
      action={action}
      texts={{
        open: t("open"),
        title: t("title"),
        description: t("description", { notes: noteCount }),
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
