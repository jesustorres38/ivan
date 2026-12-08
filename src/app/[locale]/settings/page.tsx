import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { redirectTo } from "@/i18n/redirect";
import { getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/placeholder/coming-soon";
import { buttonVariants } from "@/components/ui/button";
import { homePathByRole } from "@/lib/auth/roles";
import { loginPath } from "@/lib/auth/routes";
import { getCurrentProfile } from "@/lib/auth/session";

// Depende de la sesión: siempre se resuelve en el servidor al recibir la petición.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Placeholder");
  return { title: `${t("settings")} · ivanbcn` };
}

/**
 * Ajustes del entrenador y del cliente. Provisional: de momento solo sirve para cerrar sesión. La
 * pantalla completa llega con F5-04 (#71). El admin cierra sesión desde su propia pantalla.
 */
export default async function SettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) return redirectTo(loginPath);
  if (profile.role === "admin") return redirectTo(homePathByRole.admin);

  const t = await getTranslations("Placeholder");

  return (
    <>
      <header className="mx-auto w-full max-w-md px-4 pt-3">
        <Link
          href={homePathByRole[profile.role]}
          className={buttonVariants({ variant: "ghost" })}
        >
          <ArrowLeft aria-hidden="true" />
          {t("back")}
        </Link>
      </header>
      <ComingSoon />
    </>
  );
}
