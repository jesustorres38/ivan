import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { BrandMark } from "@/components/brand/brand-mark";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { legalOwner } from "@/lib/legal";

import { LegalLinks } from "./legal-links";

const privacySections = [
  "controller",
  "data",
  "purpose",
  "processors",
  "retention",
  "rights",
  "cookies",
] as const;
const noticeSections = [
  "owner",
  "purpose",
  "use",
  "liability",
  "ip",
  "law",
] as const;

/**
 * Política de privacidad o aviso legal: públicas, sin sesión, y estáticas (se generan al
 * compilar). El texto está en los mensajes (Legal.*), con el titular de src/lib/legal.ts.
 */
export async function LegalPage({ page }: { page: "privacy" | "notice" }) {
  const t = await getTranslations("Legal");
  const sections = page === "privacy" ? privacySections : noticeSections;

  const rich = {
    ...legalOwner,
    p: (chunks: React.ReactNode) => <p>{chunks}</p>,
    mail: (chunks: React.ReactNode) => (
      <a
        href={`mailto:${legalOwner.email}`}
        className="text-primary underline underline-offset-4"
      >
        {chunks}
      </a>
    ),
    aepd: (chunks: React.ReactNode) => (
      <a
        href="https://www.aepd.es"
        className="text-primary underline underline-offset-4"
      >
        {chunks}
      </a>
    ),
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center gap-3">
        <Link
          href="/"
          aria-label={t("back")}
          className={buttonVariants({ variant: "outline", size: "icon" })}
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
        <BrandMark withName />
      </header>

      <main className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-headline-lg text-balance">
            {t(`${page}.title`)}
          </h1>
          <p className="text-label-md text-muted-foreground">{t("updated")}</p>
        </div>
        {sections.map((key) => (
          <section
            key={key}
            aria-labelledby={`legal-${key}`}
            className="flex flex-col gap-2"
          >
            <h2 id={`legal-${key}`} className="text-title-lg">
              {page === "privacy"
                ? t(
                    `privacy.sections.${key as (typeof privacySections)[number]}.title`,
                  )
                : t(
                    `notice.sections.${key as (typeof noticeSections)[number]}.title`,
                  )}
            </h2>
            <div className="flex flex-col gap-2 text-pretty">
              {page === "privacy"
                ? t.rich(
                    `privacy.sections.${key as (typeof privacySections)[number]}.body`,
                    rich,
                  )
                : t.rich(
                    `notice.sections.${key as (typeof noticeSections)[number]}.body`,
                    rich,
                  )}
            </div>
          </section>
        ))}
      </main>

      <footer className="mt-auto border-t border-border pt-4">
        <LegalLinks />
      </footer>
    </div>
  );
}
