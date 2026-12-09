import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { redirectTo } from "@/i18n/redirect";
import { homePathByRole } from "@/lib/auth/roles";
import { loginPath, settingsPath } from "@/lib/auth/routes";
import { getCurrentProfile } from "@/lib/auth/session";

import { ChangePasswordForm } from "./change-password-form";

// Depende de la sesión: siempre se resuelve en el servidor al recibir la petición.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ChangePassword");
  return { title: `${t("title")} · ivanbcn` };
}

/** Cambiar contraseña desde Ajustes (F5-05). Como Ajustes, solo para entrenador y cliente. */
export default async function ChangePasswordPage() {
  const profile = await getCurrentProfile();
  if (!profile) return redirectTo(loginPath);
  if (profile.role === "admin") return redirectTo(homePathByRole.admin);

  const t = await getTranslations("ChangePassword");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-md items-center gap-3 px-4 py-3">
          <Link
            href={settingsPath}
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
        <p className="text-muted-foreground">{t("description")}</p>
        <ChangePasswordForm email={profile.email} />
      </main>
    </div>
  );
}
