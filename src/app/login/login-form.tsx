"use client";

import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { signIn, type LoginState } from "./actions";

const initialState: LoginState = {};

type Props = {
  /** Título y descripción de la pantalla, encima de la tarjeta del formulario. */
  heading: ReactNode;
};

/**
 * Formulario de login (diseño: docs/designs/01-inicio-de-sesion). El botón "Entrar" queda abajo, en la
 * zona del pulgar, y sigue dentro del <form> para que funcione incluso sin JavaScript.
 */
export function LoginForm({ heading }: Props) {
  const t = useTranslations("Login");
  const [state, formAction, isPending] = useActionState(signIn, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const hasError = Boolean(state.error);
  const errorProps = {
    "aria-invalid": hasError || undefined,
    "aria-describedby": hasError ? "login-error" : undefined,
  };

  return (
    <form action={formAction} className="flex flex-1 flex-col">
      <div className="my-auto flex flex-col gap-6 py-6">
        {heading}

        <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="email">{t("email")}</Label>
            <div className="relative flex items-center">
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3 size-5 text-outline"
              />
              <Input
                id="email"
                name="email"
                type="email"
                // "username" es lo que esperan los gestores de contraseñas para el identificador
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder={t("emailPlaceholder")}
                defaultValue={state.email}
                className="pl-11"
                {...errorProps}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="password">{t("password")}</Label>
            <div className="relative flex items-center">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute left-3 size-5 text-outline"
              />
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                placeholder={t("passwordPlaceholder")}
                className="pr-12 pl-11"
                {...errorProps}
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
          </div>

          <p
            id="login-error"
            role="alert"
            className="text-label-md text-destructive empty:hidden"
          >
            {state.error ? t(`errors.${state.error}`) : null}
          </p>

          <details className="group">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-sm text-label-md text-primary underline underline-offset-4 hover:text-primary-container focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
              {t("forgotPassword")}
            </summary>
            <p className="mt-1 rounded-md border border-border bg-muted p-3 text-label-md text-muted-foreground">
              {t("forgotPasswordHelp")}
            </p>
          </details>
        </div>
      </div>

      <footer className="flex flex-col gap-3 pt-3">
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? t("submitting") : t("submit")}
        </Button>
        <p className="text-center text-label-sm text-muted-foreground">
          {t("tagline")}
        </p>
      </footer>
    </form>
  );
}
