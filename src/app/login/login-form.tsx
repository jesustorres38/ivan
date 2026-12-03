"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { signIn, type LoginState } from "./actions";

const initialState: LoginState = {};

export function LoginForm() {
  const t = useTranslations("Login");
  const [state, formAction, isPending] = useActionState(signIn, initialState);
  const hasError = Boolean(state.error);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          // "username" es lo que esperan los gestores de contraseñas para el identificador
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={state.email}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? "login-error" : undefined}
          className="h-11"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">{t("password")}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? "login-error" : undefined}
          className="h-11"
        />
      </div>

      <p
        id="login-error"
        role="alert"
        className="text-sm font-medium text-destructive empty:hidden"
      >
        {state.error ? t(`errors.${state.error}`) : null}
      </p>

      <Button type="submit" className="h-11 w-full" disabled={isPending}>
        {isPending ? t("submitting") : t("submit")}
      </Button>

      <details className="text-sm">
        <summary className="cursor-pointer font-medium underline-offset-4 hover:underline">
          {t("forgotPassword")}
        </summary>
        <p className="mt-2 text-muted-foreground">{t("forgotPasswordHelp")}</p>
      </details>
    </form>
  );
}
