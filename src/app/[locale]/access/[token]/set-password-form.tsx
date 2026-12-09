"use client";

import { CircleCheck, Eye, EyeOff, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { SetPasswordState } from "./actions";
import { LinkProblemMessage } from "./link-problem";

type Props = {
  type: "invite" | "recovery";
  /** Email de la cuenta: se muestra en el alta y ayuda al gestor de contraseñas a guardarla. */
  email: string;
  heading: ReactNode;
  action: (
    state: SetPasswordState,
    formData: FormData,
  ) => Promise<SetPasswordState>;
};

const initialState: SetPasswordState = {};

/**
 * Formulario para crear la contraseña (diseños: docs/designs/03-aceptar-invitacion y
 * 02-restablecer-contrasena). El botón queda abajo, en la zona del pulgar, dentro del <form>.
 */
export function SetPasswordForm({ type, email, heading, action }: Props) {
  const t = useTranslations("AccessLink");
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  // Controlados: React vacía el formulario tras cada envío y, si hay un error, habría que volver
  // a escribir las dos contraseñas en el móvil.
  const [password, setPasswordValue] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  if (state.linkProblem)
    return <LinkProblemMessage state={state.linkProblem} />;

  // El error de la contraseña (o null), con su tipo: así solo se piden claves que existen
  const passwordError =
    state.error === "tooShort" || state.error === "tooLong"
      ? state.error
      : null;
  const confirmError = state.error === "mismatch";

  return (
    <form action={formAction} className="flex flex-1 flex-col">
      <div className="my-auto flex flex-col gap-6 py-6">
        {heading}

        <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
          {type === "invite" ? (
            <div className="flex flex-col gap-1">
              <span className="text-label-sm text-muted-foreground">
                {t("account")}
              </span>
              <span className="break-all">{email}</span>
            </div>
          ) : null}
          {/* Para que el gestor de contraseñas guarde la contraseña con el email correcto */}
          <input
            type="email"
            name="username"
            autoComplete="username"
            value={email}
            readOnly
            hidden
          />

          <div className="flex flex-col gap-1">
            <Label htmlFor="password">
              {type === "invite" ? t("createPassword") : t("newPassword")}
            </Label>
            <div className="relative flex items-center">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3 size-5 text-outline"
              />
              <Input
                id="password"
                name="password"
                value={password}
                onChange={(event) => setPasswordValue(event.target.value)}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                placeholder={t("passwordPlaceholder")}
                className="pr-12 pl-11"
                aria-invalid={passwordError ? true : undefined}
                aria-describedby={
                  passwordError
                    ? "password-hint password-error"
                    : "password-hint"
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0.5 text-on-surface-variant"
                aria-label={
                  showPassword ? t("hidePassword") : t("showPassword")
                }
                aria-pressed={showPassword}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" className="size-5" />
                ) : (
                  <Eye aria-hidden="true" className="size-5" />
                )}
              </Button>
            </div>
            <p
              id="password-hint"
              className="text-label-sm text-muted-foreground"
            >
              {t("passwordHint")}
            </p>
            {passwordError ? (
              <p
                id="password-error"
                role="alert"
                className="text-label-md text-destructive"
              >
                {t(`errors.${passwordError}`)}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
            <div className="relative flex items-center">
              <CircleCheck
                aria-hidden="true"
                className="pointer-events-none absolute left-3 size-5 text-outline"
              />
              <Input
                id="confirmPassword"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                required
                placeholder={t("confirmPlaceholder")}
                className="pr-12 pl-11"
                aria-invalid={confirmError || undefined}
                aria-describedby={confirmError ? "confirm-error" : undefined}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0.5 text-on-surface-variant"
                aria-label={
                  showConfirm ? t("hideConfirmation") : t("showConfirmation")
                }
                aria-pressed={showConfirm}
                onClick={() => setShowConfirm((shown) => !shown)}
              >
                {showConfirm ? (
                  <EyeOff aria-hidden="true" className="size-5" />
                ) : (
                  <Eye aria-hidden="true" className="size-5" />
                )}
              </Button>
            </div>
            {confirmError ? (
              <p
                id="confirm-error"
                role="alert"
                className="text-label-md text-destructive"
              >
                {t("errors.mismatch")}
              </p>
            ) : null}
          </div>

          {state.error === "unexpected" || state.error === "emailTaken" ? (
            <p role="alert" className="text-label-md text-destructive">
              {t(`errors.${state.error}`)}
            </p>
          ) : null}
        </div>
      </div>

      <footer className="pt-3">
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending
            ? t("saving")
            : type === "invite"
              ? t("submitInvite")
              : t("submitRecovery")}
        </Button>
      </footer>
    </form>
  );
}
