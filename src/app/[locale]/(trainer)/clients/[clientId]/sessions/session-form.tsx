"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { History, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NOTE_MAX } from "@/lib/notes/schema";
import {
  clearSessionDraft,
  isUntouched,
  readSessionDraft,
  writeSessionDraft,
} from "@/lib/sessions/draft";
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

import type { SessionFormState } from "./new/actions";

type Props = {
  /** "new" registra una sesión (con borrador local); "edit" cambia una ya guardada. */
  mode: "new" | "edit";
  clientName: string;
  /** Hoy (YYYY-MM-DD) en la zona del gimnasio: fecha por defecto y la más tardía permitida. */
  today: string;
  defaultValues: SessionFormValues;
  /** Duración de la última sesión, para el "Última: 45 min" junto a Duración. */
  lastDurationMin: number | null;
  closeHref: string;
  /**
   * Borrador local, solo al crear (ver lib/sessions/draft): `key` es dónde se guarda y `base`, la
   * última sesión registrada del cliente (si cambia, el borrador ya se guardó y se descarta).
   */
  draft?: { key: string; base: string | null };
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
 * Formulario rápido de nueva sesión y de editar sesión (diseño: docs/designs/06-nueva-editar-sesion). Pensado para
 * rellenarse en menos de 30 segundos entre dos clases: fecha y duración ya puestas, el resto con
 * botones grandes, y el botón de guardar fijo abajo, en la zona del pulgar.
 */
export function SessionForm({
  mode,
  clientName,
  today,
  defaultValues,
  lastDurationMin,
  closeHref,
  draft,
  action,
}: Props) {
  const draftKey = draft?.key;
  const draftBase = draft?.base ?? null;
  const formId = useId();
  const t = useTranslations("SessionForm");
  const tType = useTranslations("SessionType");
  const [state, formAction, isPending] = useActionState(action, initialState);
  const schema = useMemo(() => sessionSchema(today), [today]);
  const [draftRestored, setDraftRestored] = useState(false);
  /** Si lo escrito está guardado en el dispositivo, para el "Borrador guardado" de la cabecera. */
  const [draftSaved, setDraftSaved] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    clearErrors,
    setFocus,
    subscribe,
    control,
    formState: { errors },
  } = useForm<SessionFormValues, unknown, SessionData>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: "onTouched",
  });
  /**
   * Pone estos valores campo a campo. No con reset(): llama a form.reset() del navegador, que
   * devuelve las radios a la opción con la que se pintó la página.
   */
  const fill = useCallback(
    (values: SessionFormValues) => {
      for (const [field, value] of Object.entries(values))
        setValue(field as SessionField, value, { shouldDirty: true });
    },
    [setValue],
  );

  // Las radios marcan como inicial el valor actual: si React reaplicara el de defaultValues tras
  // recuperar el borrador, volvería a marcar la opción de entonces
  const [duration, durationCustom, type, intensity, addNote] = useWatch({
    control,
    name: ["duration", "durationCustom", "type", "intensity", "addNote"],
  });
  const addNoteField = register("addNote");

  // Al abrir, recupera lo que se escribió y no se llegó a guardar (cobertura, recarga…)
  useEffect(() => {
    if (!draftKey) return;
    const saved = readSessionDraft(draftKey, draftBase);
    if (!saved || isUntouched(saved, defaultValues)) return;
    fill(saved);
    // El borrador solo existe en el navegador: no se puede saber al pintar en el servidor
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraftRestored(true);
    setDraftSaved(true);
  }, [draftKey, draftBase, defaultValues, fill]);

  // Mientras se escribe, lo guarda en el dispositivo; si vuelve a estar como al abrir, lo borra
  useEffect(() => {
    if (!draftKey) return;
    return subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        if (isUntouched(values, defaultValues)) {
          clearSessionDraft(draftKey);
          setDraftSaved(false);
        } else {
          setDraftSaved(writeSessionDraft(draftKey, draftBase, values));
        }
      },
    });
  }, [subscribe, draftKey, draftBase, defaultValues]);

  function discardDraft() {
    fill(defaultValues);
    clearErrors();
    if (draftKey) clearSessionDraft(draftKey);
    setDraftRestored(false);
    setDraftSaved(false);
  }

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
            onClick={() => {
              if (draftKey) clearSessionDraft(draftKey);
            }}
            aria-label={t("close")}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <X aria-hidden="true" className="size-5" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="truncate font-heading text-headline-md tracking-tight">
              <span className="sr-only">
                {t(mode === "edit" ? "editTitleFor" : "titleFor", {
                  name: clientName,
                })}
              </span>
              <span aria-hidden="true">{clientName}</span>
            </h1>
            {draftSaved ? (
              <p className="text-label-sm text-muted-foreground">
                {t("draftSaved")}
              </p>
            ) : null}
          </div>
        </div>
      </header>

      {/* Abajo queda sitio para la barra fija de "Guardar sesión" */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-4 pb-28">
        <div role="status">
          {draftRestored ? (
            <div className="mb-6 flex items-center gap-3 rounded-lg bg-surface-container-high py-1 pr-1 pl-4">
              <History aria-hidden="true" className="size-5 shrink-0" />
              <p className="flex-1 text-label-lg">{t("draftRestored")}</p>
              <Button variant="ghost" onClick={discardDraft}>
                {t("draftDiscard")}
              </Button>
            </div>
          ) : null}
        </div>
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
                    defaultChecked={duration === minutes}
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
                  defaultChecked={duration === "other"}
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
                    autoFocus={!durationCustom}
                    className="h-11 w-24"
                    aria-invalid={errors.durationCustom ? true : undefined}
                    aria-describedby={describedBy("durationCustom")}
                    defaultValue={defaultValues.durationCustom}
                    {...register("durationCustom")}
                  />
                  <span aria-hidden="true" className="text-muted-foreground">
                    {t("minutesUnit")}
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
              {sessionTypes.map((option) => (
                <label key={option} className={choiceClass}>
                  <input
                    type="radio"
                    value={option}
                    className="sr-only"
                    defaultChecked={type === option}
                    {...register("type")}
                  />
                  {tType(option)}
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
                    defaultChecked={intensity === level}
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

          {/* El campo se ve con CSS al encender el interruptor: también sin JavaScript */}
          <section className="group flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <span className="flex flex-col gap-0.5">
                <span className="text-label-lg">{t("addNote")}</span>
                <span
                  id="addNote-hint"
                  className="text-label-sm text-muted-foreground"
                >
                  {t("addNoteHint")}
                </span>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-describedby="addNote-hint"
                aria-controls="note-field"
                defaultChecked={addNote}
                className="relative h-8 w-14 shrink-0 cursor-pointer appearance-none rounded-full border border-outline bg-surface-container-highest transition-colors outline-none before:absolute before:top-1/2 before:left-1 before:size-6 before:-translate-y-1/2 before:rounded-full before:border before:border-outline-variant before:bg-card before:transition-transform checked:border-primary checked:bg-primary checked:before:translate-x-6 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:before:transition-none"
                {...addNoteField}
                onChange={(event) => {
                  void addNoteField.onChange(event);
                  // Al encenderlo, a escribir: en el móvil abre el teclado
                  if (event.target.checked) setFocus("note");
                }}
              />
            </label>
            <div
              id="note-field"
              className="hidden flex-col gap-1 group-has-checked:flex"
            >
              <Label htmlFor="note">{t("noteFor", { name: clientName })}</Label>
              <Textarea
                id="note"
                rows={3}
                autoCapitalize="sentences"
                maxLength={NOTE_MAX}
                placeholder={t("notePlaceholder")}
                aria-invalid={errors.note ? true : undefined}
                aria-describedby={describedBy("note")}
                defaultValue={defaultValues.note}
                {...register("note")}
              />
              {fieldError("note")}
            </div>
          </section>

          {state.error ? (
            <p role="alert" className="text-label-md text-destructive">
              {t(
                `errors.${mode === "edit" && state.error === "notFound" ? "sessionNotFound" : state.error}`,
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
            {isPending
              ? t("saving")
              : t(mode === "edit" ? "saveChanges" : "save")}
          </Button>
        </div>
      </footer>
    </div>
  );
}
