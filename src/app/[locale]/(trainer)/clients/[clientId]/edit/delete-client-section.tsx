"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  ConfirmDeleteButton,
  type DeleteState,
} from "@/components/confirm-delete-button";

type Props = {
  name: string;
  /** Si tiene cuenta en la app: también se borra y el aviso lo dice. */
  hasAccount: boolean;
  action: () => Promise<DeleteState>;
};

/**
 * Borrar al cliente con todos sus datos (derecho de supresión, F6-05 #83). Va al final de Editar
 * cliente, después de Archivar, que es lo habitual: borrar no se puede deshacer.
 */
export function DeleteClientSection({ name, hasAccount, action }: Props) {
  const t = useTranslations("ClientDelete");

  return (
    <section
      aria-labelledby="client-delete-title"
      className="flex flex-col gap-3 rounded-lg border border-destructive/30 p-4"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="client-delete-title" className="text-title-md">
          {t("title")}
        </h2>
        <p className="text-label-sm text-muted-foreground">
          {t("description")}
        </p>
      </div>
      <ConfirmDeleteButton
        variant="button"
        icon={Trash2}
        action={action}
        texts={{
          open: t("open"),
          title: t("dialog.title", { name }),
          description: t(
            hasAccount ? "dialog.withAccount" : "dialog.withoutAccount",
          ),
          cancel: t("dialog.cancel"),
          confirm: t("dialog.confirm"),
          deleting: t("dialog.deleting"),
          errors: {
            notFound: t("errors.notFound"),
            unexpected: t("errors.unexpected"),
          },
        }}
      />
    </section>
  );
}
