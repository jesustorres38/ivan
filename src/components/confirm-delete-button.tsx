"use client";

import { Trash2 } from "lucide-react";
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

export type DeleteState = { error?: "notFound" | "unexpected" };

/** Textos ya traducidos del botón y del diálogo. */
export type ConfirmDeleteTexts = {
  /** Nombre accesible de la papelera. */
  open: string;
  title: string;
  description: string;
  cancel: string;
  confirm: string;
  deleting: string;
  errors: Record<NonNullable<DeleteState["error"]>, string>;
};

const initialState: DeleteState = {};

/**
 * Papelera de una cabecera: pide confirmación en un diálogo antes de borrar. Si sale bien, la
 * acción redirige; si no, el error se muestra en el diálogo.
 */
export function ConfirmDeleteButton({
  texts,
  action,
}: {
  texts: ConfirmDeleteTexts;
  action: () => Promise<DeleteState>;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <AlertDialog>
      <AlertDialogTrigger
        aria-label={texts.open}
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
            {texts.title}
          </AlertDialogTitle>
          <AlertDialogDescription>{texts.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {state.error ? (
          <p role="alert" className="text-label-md text-destructive">
            {texts.errors[state.error]}
          </p>
        ) : null}
        <form action={formAction}>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              {texts.cancel}
            </AlertDialogCancel>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isPending ? texts.deleting : texts.confirm}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
