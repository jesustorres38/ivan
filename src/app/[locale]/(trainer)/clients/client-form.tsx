"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CLIENT_GOAL_MAX,
  CLIENT_NAME_MAX,
  clientLevels,
  clientSchema,
  type ClientData,
  type ClientField,
  type ClientFieldError,
  type ClientFormValues,
} from "@/lib/clients/schema";
import { clientsPath } from "@/lib/trainer/routes";
import { cn } from "@/lib/utils";

import type { ClientFormState } from "./actions";

type Props = {
  mode: "create" | "edit";
  defaultValues: ClientFormValues;
  action: (
    state: ClientFormState,
    formData: FormData,
  ) => Promise<ClientFormState>;
  /** Adónde lleva la X de cerrar sin guardar: la lista al crear, el detalle al editar. */
  closeHref?: string;
  /** Contenido bajo el formulario, fuera de él (p. ej. archivar, con su propio formulario). */
  children?: ReactNode;
};

const initialState: ClientFormState = {};

/**
 * Crear y editar cliente (diseño: docs/designs/09-crear-editar-cliente). React Hook Form valida
 * en el navegador con el mismo esquema que la Server Action; sin JavaScript, el formulario se
 * envía igual y valida el servidor. El botón de guardar queda abajo, en la zona del pulgar.
 */
export function ClientForm({
  mode,
  defaultValues,
  action,
  closeHref = clientsPath,
  children,
}: Props) {
  const formId = useId();
  const t = useTranslations("ClientForm");
  const tLevel = useTranslations("ClientLevel");
  const [state, formAction, isPending] = useActionState(action, initialState);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ClientFormValues, unknown, ClientData>({
    resolver: zodResolver(clientSchema),
    defaultValues,
    // Avisa al salir de un campo, no mientras se escribe
    mode: "onTouched",
  });

  // Errores que solo sabe el servidor (p. ej. un email repetido): se muestran en su campo
  useEffect(() => {
    const entries = Object.entries(state.fieldErrors ?? {});
    entries.forEach(([field, code], index) =>
      setError(
        field as ClientField,
        { type: "server", message: code },
        { shouldFocus: index === 0 },
      ),
    );
  }, [state, setError]);

  function fieldError(field: ClientField) {
    const code = errors[field]?.message as ClientFieldError | undefined;
    if (!code) return null;
    return (
      <p
        id={`${field}-error`}
        role="alert"
        className="text-label-md text-destructive"
      >
        {t(`errors.${code}`)}
      </p>
    );
  }

  function describedBy(field: ClientField, hint?: string) {
    const ids = [hint, errors[field] ? `${field}-error` : undefined].filter(
      Boolean,
    );
    return ids.length > 0 ? ids.join(" ") : undefined;
  }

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
          <h1 className="font-heading text-headline-md tracking-tight">
            {t(`title.${mode}`)}
          </h1>
        </div>
      </header>

      {/* Abajo queda sitio para la barra fija de "Guardar cliente" */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pt-4 pb-28">
        {/* El botón de guardar está en la barra fija de abajo y envía este formulario (form=…) */}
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
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-5 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="name">{t("name")}</Label>
              <Input
                id="name"
                autoComplete="off"
                maxLength={CLIENT_NAME_MAX}
                placeholder={t("namePlaceholder")}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={describedBy("name")}
                defaultValue={defaultValues.name}
                {...register("name")}
              />
              {fieldError("name")}
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="email">{t("email")}</Label>
                <span className="text-label-sm text-muted-foreground">
                  {t("optional")}
                </span>
              </div>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t("emailPlaceholder")}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={describedBy("email", "email-hint")}
                defaultValue={defaultValues.email}
                {...register("email")}
              />
              <p
                id="email-hint"
                className="text-label-sm text-muted-foreground"
              >
                {t("emailHint")}
              </p>
              {fieldError("email")}
            </div>

            <fieldset
              className="flex flex-col gap-2"
              aria-describedby={describedBy("level")}
            >
              <legend className="mb-2 text-label-lg">{t("level")}</legend>
              <div className="flex flex-wrap gap-2">
                {clientLevels.map((level) => (
                  <label
                    key={level}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "cursor-pointer has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    )}
                  >
                    <input
                      type="radio"
                      value={level}
                      className="sr-only"
                      defaultChecked={defaultValues.level === level}
                      {...register("level")}
                    />
                    {tLevel(level)}
                  </label>
                ))}
              </div>
              {fieldError("level")}
            </fieldset>

            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="goal">{t("goal")}</Label>
                <span className="text-label-sm text-muted-foreground">
                  {t("optional")}
                </span>
              </div>
              <Textarea
                id="goal"
                rows={3}
                maxLength={CLIENT_GOAL_MAX}
                placeholder={t("goalPlaceholder")}
                aria-invalid={errors.goal ? true : undefined}
                aria-describedby={describedBy("goal")}
                defaultValue={defaultValues.goal}
                {...register("goal")}
              />
              {fieldError("goal")}
            </div>
          </div>

          {state.error ? (
            <p role="alert" className="text-label-md text-destructive">
              {t(`errors.${state.error}`)}
            </p>
          ) : null}
        </form>

        {children}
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
            {isPending ? t("saving") : t("save")}
          </Button>
        </div>
      </footer>
    </div>
  );
}
