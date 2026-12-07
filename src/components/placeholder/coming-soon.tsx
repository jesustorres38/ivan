import { getTranslations } from "next-intl/server";

import { SignOutButtons } from "@/components/auth/sign-out-buttons";

/**
 * Ajustes provisionales hasta que llegue la pantalla de verdad (F5-04, #71). Mientras tanto, los
 * botones de cerrar sesión viven aquí.
 */
export async function ComingSoon() {
  const t = await getTranslations("Placeholder");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 p-4">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold">{t("settings")}</h1>
        <p className="text-muted-foreground">{t("settingsSoon")}</p>
      </div>
      <SignOutButtons />
    </main>
  );
}
