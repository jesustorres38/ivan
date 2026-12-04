import { getTranslations } from "next-intl/server";

import { SignOutButtons } from "@/components/auth/sign-out-buttons";

type Props = { titleKey: "admin" | "trainer" | "client" };

/**
 * Pantalla provisional de inicio de cada rol, hasta que lleguen las de verdad (fases 3 y 4).
 * Mientras no exista la pantalla de Ajustes (F5-04, #71), los botones de cerrar sesión viven aquí.
 */
export async function ComingSoon({ titleKey }: Props) {
  const t = await getTranslations("Placeholder");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 p-4">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold">{t(titleKey)}</h1>
        <p className="text-muted-foreground">{t("comingSoon")}</p>
      </div>
      <SignOutButtons />
    </main>
  );
}
