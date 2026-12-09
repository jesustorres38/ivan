"use client";

import { CircleCheck, Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState, type ComponentType } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { changePassword, type ChangePasswordState } from "./actions";

const initialState: ChangePasswordState = {};

type Field = "currentPassword" | "password" | "confirmPassword";

/** Qué campo señala cada error. Los que no están aquí salen al final del formulario. */
const fieldOfError: Partial<
  Record<NonNullable<ChangePasswordState["error"]>, Field>
> = {
  currentRequired: "currentPassword",
  wrongCurrent: "currentPassword",
  tooShort: "password",
  tooLong: "password",
  samePassword: "password",
  mismatch: "confirmPassword",
};

/**
 * Cambiar contraseña (Ajustes → Seguridad). Mismo aspecto que crear una contraseña
 * (docs/designs/02-restablecer-contrasena), con la actual delante. El botón queda abajo, en la
 * zona del pulgar, dentro del <form>.
 */
export function ChangePasswordForm({ email }: { email: string }) {
  const t = useTranslations("ChangePassword");
  const [state, formAction, isPending] = useActionState(
    changePassword,
    initialState,
  );
  // Controlados: React vacía el formulario tras cada envío y, si hay un error, habría que volver
  // a escribir las tres contraseñas en el móvil.
  const [values, setValues] = useState<Record<Field, string>>({
    currentPassword: "",
    password: "",
    confirmPassword: "",
  });

  const errorField = state.error ? fieldOfError[state.error] : undefined;

  function field(
    name: Field,
    icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>,
    autoComplete: "current-password" | "new-password",
    hint?: string,
  ) {
    return (
      <PasswordField
        name={name}
        icon={icon}
        autoComplete={autoComplete}
        value={values[name]}
        onChange={(value) =>
          setValues((previous) => ({ ...previous, [name]: value }))
        }
        hint={hint}
        error={
          errorField === name && state.error
            ? t(`errors.${state.error}`)
            : undefined
        }
      />
    );
  }

  return (
    <form action={formAction} className="flex flex-1 flex-col">
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
        {/* Para que el gestor de contraseñas actualice la de esta cuenta */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        {field("currentPassword", KeyRound, "current-password")}
        {field("password", Lock, "new-password", t("passwordHint"))}
        {field("confirmPassword", CircleCheck, "new-password")}

        {state.error && !errorField ? (
          <p role="alert" className="text-label-md text-destructive">
            {t(`errors.${state.error}`)}
          </p>
        ) : null}
      </div>

      <footer className="mt-auto pt-6">
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? t("saving") : t("submit")}
        </Button>
      </footer>
    </form>
  );
}

function PasswordField({
  name,
  icon: Icon,
  autoComplete,
  value,
  onChange,
  hint,
  error,
}: {
  name: Field;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  autoComplete: "current-password" | "new-password";
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
}) {
  const t = useTranslations("ChangePassword");
  const [shown, setShown] = useState(false);
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={name}>{t(`fields.${name}.label`)}</Label>
      <div className="relative flex items-center">
        <Icon
          aria-hidden={true}
          className="pointer-events-none absolute left-3 size-5 text-outline"
        />
        <Input
          id={name}
          name={name}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          required
          placeholder={t(`fields.${name}.placeholder`)}
          className="pr-12 pl-11"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-0.5 text-on-surface-variant"
          aria-label={
            shown ? t(`fields.${name}.hide`) : t(`fields.${name}.show`)
          }
          aria-pressed={shown}
          onClick={() => setShown((current) => !current)}
        >
          {shown ? (
            <EyeOff aria-hidden="true" className="size-5" />
          ) : (
            <Eye aria-hidden="true" className="size-5" />
          )}
        </Button>
      </div>
      {hint ? (
        <p id={hintId} className="text-label-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-label-md text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
