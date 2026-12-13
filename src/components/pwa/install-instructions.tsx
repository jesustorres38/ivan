import { useTranslations } from "next-intl";

import type { InstallPlatform } from "@/lib/pwa/platform";

const strong = (chunks: React.ReactNode) => (
  <strong className="font-semibold text-foreground">{chunks}</strong>
);

/**
 * Cómo instalar la app en el iPhone y en Android (diseño: docs/designs/12-ajustes, "Instalar app
 * en el móvil"). Sirve en Ajustes, con los dos, y en el aviso de inicio, solo con el del móvil.
 */
export function InstallInstructions({
  platforms = ["ios", "android"],
}: {
  platforms?: InstallPlatform[];
}) {
  const t = useTranslations("InstallApp");

  return (
    <div className="flex flex-col gap-2">
      {platforms.map((platform) => (
        <div
          key={platform}
          className="flex flex-col gap-1 rounded-md border border-border bg-surface-container-low p-3"
        >
          <span className="text-label-md">{t(`${platform}.label`)}</span>
          <p className="text-pretty text-muted-foreground">
            {t.rich(`${platform}.steps`, { strong })}
          </p>
        </div>
      ))}
    </div>
  );
}
