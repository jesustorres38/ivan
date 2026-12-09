"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  type ReactNode,
} from "react";
import { useForm } from "react-hook-form";

import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  NOTE_MAX,
  noteSchema,
  type NoteData,
  type NoteFieldError,
  type NoteFormValues,
} from "@/lib/notes/schema";

import type { NoteFormState } from "./actions";

type Props = {
  mode: "new" | "edit";
  clientName: string;
  defaultValues: NoteFormValues;
  /** Adónde lleva la X de cerrar sin guardar: la pestaña Notas del cliente. */
  closeHref: string;
  action: (state: NoteFormState, formData: FormData) => Promise<NoteFormState>;
  /** Al editar, la papelera de la cabecera. */
  deleteButton?: ReactNode;
};

const initialState: NoteFormState = {};

/**
 * Nueva nota general y editar nota (diseño: docs/designs/08-nueva-editar-nota-general). Un solo
 * campo de texto, pensado para dictarlo con el teclado del móvil, y el botón de guardar fijo
 * abajo. React Hook Form valida con el mismo esquema que la Server Action; sin JavaScript, valida
 * el servidor.
 */
export function NoteForm({
  mode,
  clientName,
  defaultValues,
  closeHref,
  action,
  deleteButton,
}: Props) {
  const formId = useId();
  const t = useTranslations("NoteForm");
  const [state, formAction, isPending] = useActionState(action, initialState);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NoteFormValues, unknown, NoteData>({
    resolver: zodResolver(noteSchema),
    defaultValues,
    mode: "onTouched",
  });

  // Errores que solo sabe el servidor: se muestran en el campo
  useEffect(() => {
    if (state.fieldErrors?.body)
      setError(
        "body",
        { type: "server", message: state.fieldErrors.body },
        { shouldFocus: true },
      );
  }, [state, setError]);

  const bodyError = errors.body?.message as NoteFieldError | undefined;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            href={closeHref}
            aria-label={t("close")}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <X aria-hidden="true" className="size-5" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="font-heading text-headline-md tracking-tight">
              {t(`title.${mode}`)}
            </h1>
            <p className="truncate text-label-sm text-muted-foreground">
              {t("forClient", { name: clientName })}
            </p>
          </div>
          {deleteButton}
        </div>
      </header>

      {/* Abajo queda sitio para la barra fija de "Guardar nota" */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-4 pb-28">
        <p className="flex items-center gap-3 rounded-lg border border-border bg-muted px-4 py-3 text-label-md">
          <Eye aria-hidden="true" className="size-5 shrink-0 text-primary" />
          {t("visibility")}
        </p>

        <form
          id={formId}
          action={formAction}
          noValidate
          onSubmit={(event) => {
            const form = event.currentTarget;
            void handleSubmit(() => {
              // Ya validado: se envía el formulario tal cual, como haría el navegador sin JavaScript
              startTransition(() => formAction(new FormData(form)));
            })(event);
          }}
          className="flex flex-col gap-1"
        >
          <Label htmlFor="body">{t("body")}</Label>
          <Textarea
            id="body"
            rows={7}
            required
            autoFocus={mode === "new"}
            autoCapitalize="sentences"
            maxLength={NOTE_MAX}
            placeholder={t("bodyPlaceholder")}
            aria-invalid={bodyError ? true : undefined}
            aria-describedby={bodyError ? "body-hint body-error" : "body-hint"}
            {...register("body")}
          />
          <p id="body-hint" className="text-label-sm text-muted-foreground">
            {t("bodyHint")}
          </p>
          {bodyError ? (
            <p
              id="body-error"
              role="alert"
              className="text-label-md text-destructive"
            >
              {t(`errors.${bodyError}`)}
            </p>
          ) : null}

          {state.error ? (
            <p role="alert" className="mt-3 text-label-md text-destructive">
              {t(
                `errors.${mode === "edit" && state.error === "notFound" ? "noteNotFound" : state.error}`,
              )}
            </p>
          ) : null}
        </form>
      </main>

      <footer className="fixed inset-x-0 bottom-0 border-t border-border bg-background p-4">
        <div className="mx-auto w-full max-w-2xl">
          <Button
            type="submit"
            form={formId}
            size="lg"
            className="w-full"
            disabled={isPending}
          >
            {isPending ? t("saving") : t(`save.${mode}`)}
          </Button>
        </div>
      </footer>
    </div>
  );
}
