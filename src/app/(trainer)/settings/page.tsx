import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { ComingSoon } from "@/components/placeholder/coming-soon";
import { buttonVariants } from "@/components/ui/button";
import { clientsPath } from "@/lib/trainer/routes";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Placeholder");
  return { title: `${t("settings")} · ivanbcn` };
}

// Provisional: de momento solo sirve para cerrar sesión. La pantalla completa llega con F5-04 (#71).
export default async function SettingsPage() {
  const t = await getTranslations("Placeholder");

  return (
    <>
      <header className="mx-auto w-full max-w-md px-4 pt-3">
        <Link
          href={clientsPath}
          className={buttonVariants({ variant: "ghost" })}
        >
          <ArrowLeft aria-hidden="true" />
          {t("back")}
        </Link>
      </header>
      <ComingSoon titleKey="settings" />
    </>
  );
}
