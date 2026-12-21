"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { ShareLink } from "@/components/access-links/share-link";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { Button } from "@/components/ui/button";
import type { Trainer } from "@/lib/admin/trainers";
import { cn } from "@/lib/utils";

import {
  deleteTrainerAction,
  generateLinkAction,
  type GenerateLinkState,
} from "./actions";

const initialState: GenerateLinkState = {};

const badgeByAccess = {
  active: "bg-success-container text-on-success-container",
  pending: "bg-surface-container-high text-primary",
  expired: "bg-destructive/10 text-destructive",
} as const;

/**
 * Un entrenador con su estado y el botón para generar su enlace: recuperación si ya tiene acceso,
 * o un enlace de alta nuevo si aún no ha creado la contraseña (el anterior no se puede volver a
 * ver: solo se guarda su hash).
 */
export function TrainerRow({ trainer }: { trainer: Trainer }) {
  const t = useTranslations("AdminTrainers");
  const type = trainer.access === "active" ? "recovery" : "invite";
  const [state, formAction, isPending] = useActionState(
    generateLinkAction.bind(null, trainer.id, type),
    initialState,
  );

  return (
    <li className="flex flex-col gap-3 border-t border-border px-4 py-3 first:border-t-0">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 md:grid-cols-[1fr_1.4fr_0.8fr_14rem]">
        <span className="font-medium">{trainer.displayName}</span>
        <span className="col-start-1 row-start-2 font-mono text-label-sm break-all text-muted-foreground md:col-start-auto md:row-start-auto">
          {trainer.email}
        </span>
        <span className="col-start-2 row-start-1 md:col-start-auto md:row-start-auto">
          <span
            className={cn(
              "inline-flex rounded-full px-2 py-1 text-label-sm",
              badgeByAccess[trainer.access],
            )}
          >
            {t(`access.${trainer.access}`)}
          </span>
        </span>
        <div className="col-span-2 mt-2 flex gap-2 md:col-span-1 md:mt-0 md:justify-self-end">
          <form action={formAction} className="flex-1 md:flex-none">
            <Button
              type="submit"
              variant="outline"
              className="w-full text-primary md:w-auto"
              disabled={isPending}
            >
              {isPending
                ? t("generating")
                : type === "recovery"
                  ? t("generateRecovery")
                  : t("generateInvite")}
              <span className="sr-only">
                {t("forTrainer", { name: trainer.displayName })}
              </span>
            </Button>
          </form>
          <ConfirmDeleteButton
            action={deleteTrainerAction.bind(null, trainer.id)}
            texts={{
              open: t("delete.open", { name: trainer.displayName }),
              title: t("delete.title", { name: trainer.displayName }),
              description: t("delete.description"),
              cancel: t("delete.cancel"),
              confirm: t("delete.confirm"),
              deleting: t("delete.deleting"),
              errors: {
                notFound: t("delete.errors.notFound"),
                unexpected: t("delete.errors.unexpected"),
              },
            }}
          />
        </div>
      </div>

      {state.error ? (
        <p role="alert" className="text-label-md text-destructive">
          {t("errors.unexpected")}
        </p>
      ) : null}
      {state.link ? (
        <ShareLink
          url={state.link.url}
          message={state.link.message}
          title={t(`linkTitle.${state.link.type}`, {
            name: state.link.trainerName,
          })}
          expiry={t(`expiry.${state.link.type}`)}
        />
      ) : null}
    </li>
  );
}
