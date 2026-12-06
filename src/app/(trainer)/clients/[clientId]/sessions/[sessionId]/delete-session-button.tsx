"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { DeleteSessionState } from "./actions";

type Props = {
  /** Notas de la sesión: se borran con ella y el aviso lo dice. */
  noteCount: number;
  action: () => Promise<DeleteSessionState>;
};

const initialState: DeleteSessionState = {};

/** Papelera del detalle de sesión: pide confirmación antes de borrar (diseño: 07-detalle-de-sesion). */
export function DeleteSessionButton({ noteCount, action }: Props) {
  const t = useTranslations("SessionDetail.delete");
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <AlertDialog>
      <AlertDialogTrigger
        aria-label={t("open")}
        className={cn(
          buttonVariants({ variant: "outline", size: "icon" }),
          "text-destructive hover:text-destructive",
        )}
      >
        <Trash2 aria-hidden="true" className="size-5" />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-title-lg">
            {t("title")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("description", { notes: noteCount })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {state.error ? (
          <p role="alert" className="text-label-md text-destructive">
            {t(`errors.${state.error}`)}
          </p>
        ) : null}
        <form action={formAction}>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              {t("cancel")}
            </AlertDialogCancel>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isPending ? t("deleting") : t("confirm")}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
