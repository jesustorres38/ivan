"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useMemo,
} from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DURATION_MAX,
  DURATION_MIN,
  durationPresets,
  intensityLevels,
  SESSION_TEXT_MAX,
  sessionSchema,
  sessionTypes,
  type SessionData,
  type SessionField,
  type SessionFieldError,
  type SessionFormValues,
} from "@/lib/sessions/schema";
import { cn } from "@/lib/utils";

import type { SessionFormState } from "./actions";

type Props = {
  clientName: string;
  /** Hoy (YYYY-MM-DD) en la zona del gimnasio: fecha por defecto y la más tardía permitida. */
  today: string;
  defaultValues: SessionFormValues;
  /** Duración de la última sesión, para el "Última: 45 min" junto a Duración. */
  lastDurationMin: number | null;
  closeHref: string;
  action: (
    state: SessionFormState,
    formData: FormData,
  ) => Promise<SessionFormState>;
};

const initialState: SessionFormState = {};

/** Botón-radio grande: el input real queda oculto y la etiqueta hace de botón. */
const choiceClass = cn(
  buttonVariants({ variant: "outline" }),
  "cursor-pointer px-3 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
);

/**
 * Formulario rápido de nueva sesión (diseño: docs/designs/06-nueva-editar-sesion). Pensado para
 * rellenarse en menos de 30 segundos entre dos clases: fecha y duración ya puestas, el resto con
 * botones grandes, y el botón de guardar fijo abajo, en la zona del pulgar.
 */
export function SessionForm({
  clientName,
  today,
  defaultValues,
  lastDurationMin,
  closeHref,
  action,
}: Props) {
  const formId = useId();
  const t = useTranslations("SessionForm");
  const tType = useTranslations("SessionType");
  const [state, formAction, isPending] = useActionState(action, initialState);
  const schema = useMemo(() => sessionSchema(today), [today]);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    control,
    formState: { errors },
  } = useForm<SessionFormValues, unknown, SessionData>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onTouched",
  });
  const duration = useWatch({ control, name: "duration" });

  // Errores que solo sabe el servidor: se muestran en su campo
  useEffect(() => {
    const entries = Object.entries(state.fieldErrors ?? {});
    entries.forEach(([field, code], index) =>
      setError(
        field as SessionField,
        { type: "server", message: code },
        { shouldFocus: index === 0 },
      ),
    );
  }, [state, setError]);

  function fieldError(field: SessionField) {
    const code = errors[field]?.message as SessionFieldError | undefined;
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

  /** Ids de los errores visibles de estos campos, para aria-describedby. */
  function describedBy(...fields: SessionField[]) {
    const ids = fields
      .filter((field) => errors[field])
      .map((field) => `${field}-error`);
    return ids.join(" ") || undefined;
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
          <h1 className="min-w-0 flex-1 truncate font-heading text-headline-md tracking-tight">
            <span className="sr-only">
              {t("titleFor", { name: clientName })}
            </span>
            <span aria-hidden="true">{clientName}</span>
          </h1>
        </div>
      </header>

      {/* Abajo queda sitio para la barra fija de "Guardar sesión" */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-4 pb-28">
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
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="date">{t("date")}</Label>
            <Input
              id="date"
              type="date"
              max={today}
              required
              className="w-auto self-start"
              aria-invalid={errors.date ? true : undefined}
              aria-describedby={describedBy("date")}
              defaultValue={defaultValues.date}
              {...register("date")}
            />
            {fieldError("date")}
          </div>

          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={describedBy("duration", "durationCustom")}
          >
            <legend className="mb-2 flex w-full items-baseline justify-between gap-2">
              <span className="text-label-lg">{t("duration")}</span>{" "}
              {lastDurationMin === null ? null : (
                <span className="text-label-sm text-muted-foreground">
                  {t("lastDuration", { minutes: lastDurationMin })}
                </span>
              )}
            </legend>
            <div className="grid grid-cols-4 gap-2">
              {durationPresets.map((minutes) => (
                <label key={minutes} className={choiceClass}>
                  <input
                    type="radio"
                    value={minutes}
                    defaultChecked={defaultValues.duration === minutes}
                    className="sr-only"
                    {...register("duration")}
                  />
                  {t("minutes", { minutes })}
                </label>
              ))}
              <label className={choiceClass}>
                <input
                  type="radio"
                  value="other"
                  defaultChecked={defaultValues.duration === "other"}
                  className="sr-only"
                  {...register("duration")}
                />
                {t("durationOther")}
              </label>
              {duration === "other" ? (
                <div className="col-span-3 flex items-center gap-2">
                  <Label htmlFor="durationCustom" className="sr-only">
                    {t("durationCustom")}
                  </Label>
                  <Input
                    id="durationCustom"
                    type="number"
                    inputMode="numeric"
                    min={DURATION_MIN}
                    max={DURATION_MAX}
                    autoFocus={!defaultValues.durationCustom}
                    className="h-11 w-24"
                    aria-invalid={errors.durationCustom ? true : undefined}
                    aria-describedby={describedBy("durationCustom")}
                    defaultValue={defaultValues.durationCustom}
                    {...register("durationCustom")}
                  />
                  <span aria-hidden="true" className="text-muted-foreground">
                    min
                  </span>
                </div>
              ) : null}
            </div>
            {fieldError("duration")}
            {fieldError("durationCustom")}
          </fieldset>

          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={describedBy("type")}
          >
            <legend className="mb-2 text-label-lg">{t("type")}</legend>
            <div className="flex flex-wrap gap-2">
              {sessionTypes.map((type) => (
                <label key={type} className={choiceClass}>
                  <input
                    type="radio"
                    value={type}
                    className="sr-only"
                    defaultChecked={defaultValues.type === type}
                    {...register("type")}
                  />
                  {tType(type)}
                </label>
              ))}
            </div>
            {fieldError("type")}
          </fieldset>

          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={describedBy("intensity")}
          >
            <legend className="mb-2 flex w-full items-baseline justify-between gap-2">
              <span className="text-label-lg">{t("intensity")}</span>{" "}
              <span className="text-label-sm text-muted-foreground">
                {t("intensityHint")}
              </span>
            </legend>
            <div className="grid grid-cols-5 gap-2">
              {intensityLevels.map((level) => (
                <label key={level} className={choiceClass}>
                  <input
                    type="radio"
                    value={level}
                    className="sr-only"
                    defaultChecked={defaultValues.intensity === level}
                    {...register("intensity")}
                    onClick={() => {
                      // Es opcional: tocar la marcada la quita
                      if (getValues("intensity") === level)
                        setValue("intensity", "", { shouldDirty: true });
                    }}
                  />
                  {level}
                </label>
              ))}
            </div>
            {fieldError("intensity")}
          </fieldset>

          {(["objective", "toImprove", "wentWell"] as const).map((field) => (
            <div key={field} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={field}>{t(field)}</Label>
                <span className="text-label-sm text-muted-foreground">
                  {t("optional")}
                </span>
              </div>
              <Input
                id={field}
                autoComplete="off"
                autoCapitalize="sentences"
                maxLength={SESSION_TEXT_MAX}
                placeholder={t(`${field}Placeholder`)}
                aria-invalid={errors[field] ? true : undefined}
                aria-describedby={describedBy(field)}
                defaultValue={defaultValues[field]}
                {...register(field)}
              />
              {fieldError(field)}
            </div>
          ))}

          {state.error ? (
            <p role="alert" className="text-label-md text-destructive">
              {t(`errors.${state.error}`)}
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
            {isPending ? t("saving") : t("save")}
          </Button>
        </div>
      </footer>
    </div>
  );
}
