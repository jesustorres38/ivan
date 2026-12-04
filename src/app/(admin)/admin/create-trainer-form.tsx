"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { ShareLink } from "@/components/access-links/share-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { createTrainerAction, type CreateTrainerState } from "./actions";

const initialState: CreateTrainerState = {};

/** "Dar de alta entrenador" (diseño: docs/designs/13-administracion). */
export function CreateTrainerForm() {
  const t = useTranslations("AdminTrainers");
  const [state, formAction, isPending] = useActionState(
    createTrainerAction,
    initialState,
  );
  const hasError = Boolean(state.error);

  return (
    <div className="flex flex-col gap-4">
      <form
        action={formAction}
        // Tras crear uno, el formulario se vacía para el siguiente; tras un error, conserva los datos.
        key={state.link?.url ?? "form"}
        className="grid grid-cols-1 items-end gap-3 md:grid-cols-3"
      >
        <div className="flex flex-col gap-1">
          <Label htmlFor="displayName">{t("name")}</Label>
          <Input
            id="displayName"
            name="displayName"
            autoComplete="off"
            required
            maxLength={100}
            placeholder={t("namePlaceholder")}
            defaultValue={state.values?.displayName}
            aria-invalid={state.error === "invalid" || undefined}
            aria-describedby={hasError ? "create-trainer-error" : undefined}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="email">{t("email")}</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            placeholder={t("emailPlaceholder")}
            defaultValue={state.values?.email}
            aria-invalid={
              state.error === "invalid" ||
              state.error === "emailTaken" ||
              undefined
            }
            aria-describedby={hasError ? "create-trainer-error" : undefined}
          />
        </div>
        <Button type="submit" disabled={isPending}>
          {isPending ? t("creating") : t("create")}
        </Button>
        <p
          id="create-trainer-error"
          role="alert"
          className="text-label-md text-destructive empty:hidden md:col-span-3"
        >
          {state.error ? t(`errors.${state.error}`) : null}
        </p>
      </form>

      {state.link ? (
        <ShareLink
          url={state.link.url}
          message={state.link.message}
          title={t("linkTitle.invite", { name: state.link.trainerName })}
          expiry={t("expiry.invite")}
        />
      ) : null}
    </div>
  );
}
