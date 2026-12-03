import { getTranslations } from "next-intl/server";

type Props = { titleKey: "admin" | "trainer" | "client" };

/** Pantalla provisional de inicio de cada rol, hasta que lleguen las de verdad (fases 3 y 4). */
export async function ComingSoon({ titleKey }: Props) {
  const t = await getTranslations("Placeholder");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center">
      <h1 className="text-2xl font-semibold">{t(titleKey)}</h1>
      <p className="text-muted-foreground">{t("comingSoon")}</p>
    </main>
  );
}
