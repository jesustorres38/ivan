import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { BrandMark } from "@/components/brand/brand-mark";
import { LegalLinks } from "@/components/legal/legal-links";

import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Login");
  return { title: `${t("title")} · ivanbcn` };
}

// Diseño: docs/designs/01-inicio-de-sesion. El selector ES/EN llega con las rutas por idioma (#67).
export default async function LoginPage() {
  const t = await getTranslations("Login");

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6">
      <header>
        <BrandMark withName />
      </header>

      <main className="flex flex-1 flex-col">
        <LoginForm
          heading={
            <section className="flex flex-col gap-2">
              <h1 className="text-display-lg-mobile text-balance">
                {t("title")}
              </h1>
              <p className="text-pretty text-muted-foreground">
                {t("description")}
              </p>
            </section>
          }
        />
      </main>

      <footer className="pt-6">
        <LegalLinks />
      </footer>
    </div>
  );
}
