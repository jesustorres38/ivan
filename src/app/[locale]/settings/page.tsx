import { ArrowLeft, ChevronRight, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SignOutButtons } from "@/components/auth/sign-out-buttons";
import { LegalLinks } from "@/components/legal/legal-links";
import { InstallInstructions } from "@/components/pwa/install-instructions";
import { SavedNotice } from "@/components/saved-notice";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { redirectTo } from "@/i18n/redirect";
import { homePathByRole } from "@/lib/auth/roles";
import {
  changePasswordPath,
  loginPath,
  passwordChangedParam,
} from "@/lib/auth/routes";
import { getCurrentProfile } from "@/lib/auth/session";

import { LocaleSwitcher } from "./locale-switcher";

// Depende de la sesión: siempre se resuelve en el servidor al recibir la petición.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Settings");
  return { title: `${t("title")} · ivanbcn` };
}

/**
 * Ajustes del entrenador y del cliente (diseño: docs/designs/12-ajustes): idioma, cómo instalar la
 * app y seguridad. El admin no tiene Ajustes: cierra sesión desde su propia pantalla.
 */
export default async function SettingsPage({
  searchParams,
}: PageProps<"/[locale]/settings">) {
  const profile = await getCurrentProfile();
  if (!profile) return redirectTo(loginPath);
  if (profile.role === "admin") return redirectTo(homePathByRole.admin);

  const t = await getTranslations("Settings");
  const tInstall = await getTranslations("InstallApp");
  // Al volver de cambiar la contraseña
  const passwordChanged = (await searchParams)[passwordChangedParam] === "1";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-md items-center gap-3 px-4 py-3">
          <Link
            href={homePathByRole[profile.role]}
            aria-label={t("back")}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
          <h1 className="font-heading text-headline-md tracking-tight">
            {t("title")}
          </h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pt-4 pb-6">
        {passwordChanged ? (
          <SavedNotice
            param={passwordChangedParam}
            message={t("passwordChanged")}
          />
        ) : null}

        <section className="rounded-lg border border-border bg-card p-4">
          <LocaleSwitcher />
        </section>

        <section
          aria-labelledby="install-title"
          className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
          <h2
            id="install-title"
            className="flex items-center gap-2 text-title-md"
          >
            <Smartphone aria-hidden="true" className="size-5 text-primary" />
            {tInstall("title")}
          </h2>
          <InstallInstructions />
        </section>

        <section
          aria-labelledby="security-title"
          className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
          <h2 id="security-title" className="text-title-md">
            {t("security.title")}
          </h2>
          <Link
            href={changePasswordPath}
            className={buttonVariants({
              variant: "outline",
              className: "w-full justify-between",
            })}
          >
            {t("security.changePassword")}
            <ChevronRight
              aria-hidden="true"
              className="size-5 text-on-surface-variant"
            />
          </Link>
          <SignOutButtons />
        </section>

        <section className="px-1 pt-2">
          <LegalLinks />
        </section>
      </main>
    </div>
  );
}
