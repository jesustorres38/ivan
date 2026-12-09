"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { locales } from "@/i18n/routing";
import { cn } from "@/lib/utils";

import { updateLocale, type UpdateLocaleState } from "./actions";

const initialState: UpdateLocaleState = {};

/**
 * Selector de idioma de Ajustes (diseño: docs/designs/12-ajustes). Cada idioma es un botón del
 * mismo formulario, así que funciona incluso sin JavaScript. Muestra el código (ES, EN) y anuncia
 * el nombre del idioma en ese idioma, con el código incluido ("English, EN"): el nombre
 * accesible tiene que contener el texto visible para que funcione el control por voz (WCAG 2.5.3).
 * Sin paréntesis: axe los ignora al comparar el nombre con el texto visible.
 */
export function LocaleSwitcher() {
  const t = useTranslations("Settings.language");
  const current = useLocale();
  const [state, action, isPending] = useActionState(updateLocale, initialState);

  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="language-title" className="text-title-md">
            {t("title")}
          </h2>
          <p id="language-help" className="text-label-sm text-muted-foreground">
            {t("help")}
          </p>
        </div>
        <div
          role="group"
          aria-labelledby="language-title"
          aria-describedby="language-help language-error"
          className="inline-flex shrink-0 gap-1 rounded-md border border-border bg-muted p-1"
        >
          {locales.map((locale) => {
            const selected = locale === current;
            const code = locale.toUpperCase();
            return (
              <button
                key={locale}
                type="submit"
                name="locale"
                value={locale}
                lang={locale}
                aria-label={t("option", { name: t(`names.${locale}`), code })}
                aria-pressed={selected}
                disabled={isPending}
                className={cn(
                  buttonVariants({ variant: selected ? "outline" : "ghost" }),
                  "min-w-11 px-2 text-label-md",
                  selected
                    ? "bg-card text-foreground"
                    : "text-muted-foreground",
                )}
              >
                {code}
              </button>
            );
          })}
        </div>
      </div>
      <p
        id="language-error"
        role="alert"
        className="text-label-md text-destructive empty:hidden"
      >
        {state.error ? t(`errors.${state.error}`) : null}
      </p>
    </form>
  );
}
