"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import {
  signOut,
  signOutEverywhere,
  type SignOutEverywhereState,
} from "@/lib/auth/sign-out";

const initialState: SignOutEverywhereState = {};

function SignOutButton() {
  const t = useTranslations("SignOut");
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant="outline"
      className="w-full"
      disabled={pending}
    >
      <LogOut aria-hidden="true" />
      {pending ? t("signingOut") : t("signOut")}
    </Button>
  );
}

/**
 * Cerrar sesión en este dispositivo y en todos (diseño: docs/designs/12-ajustes, "Seguridad").
 * Son formularios con Server Actions: funcionan incluso sin JavaScript.
 */
export function SignOutButtons() {
  const t = useTranslations("SignOut");
  const [state, everywhereAction, isPending] = useActionState(
    signOutEverywhere,
    initialState,
  );

  return (
    <div className="flex flex-col gap-3">
      <form action={signOut}>
        <SignOutButton />
      </form>

      <form action={everywhereAction} className="flex flex-col gap-2">
        <Button
          type="submit"
          variant="outline"
          className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={isPending}
          aria-describedby="sign-out-everywhere-help sign-out-everywhere-error"
        >
          <LogOut aria-hidden="true" />
          {isPending ? t("signingOut") : t("signOutEverywhere")}
        </Button>
        <p
          id="sign-out-everywhere-help"
          className="text-label-sm text-muted-foreground"
        >
          {t("signOutEverywhereHelp")}
        </p>
        <p
          id="sign-out-everywhere-error"
          role="alert"
          className="text-label-md text-destructive empty:hidden"
        >
          {state.error ? t(`errors.${state.error}`) : null}
        </p>
      </form>
    </div>
  );
}
