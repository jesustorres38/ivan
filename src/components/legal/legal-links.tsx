import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { legalNoticePath, privacyPath } from "@/lib/auth/routes";

/** Enlaces a la privacidad y al aviso legal: en el login, en Ajustes y en las propias páginas. */
export async function LegalLinks() {
  const t = await getTranslations("Legal");

  return (
    <nav aria-label={t("nav")}>
      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-label-md">
        <li>
          <Link
            href={privacyPath}
            className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {t("privacyLink")}
          </Link>
        </li>
        <li>
          <Link
            href={legalNoticePath}
            className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {t("noticeLink")}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
