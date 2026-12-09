import { CircleAlert } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { loginPath } from "@/lib/auth/routes";
import { cn } from "@/lib/utils";

import type { LinkProblem } from "./actions";

/**
 * Mensaje claro cuando el enlace no sirve: qué ha pasado y qué hacer. Lo usan la página (al
 * abrir el enlace) y el formulario (si deja de valer mientras estaba abierto).
 */
export function LinkProblemMessage({ state }: { state: LinkProblem }) {
  const t = useTranslations("AccessLink.problems");

  return (
    <div className="flex flex-1 flex-col">
      <section className="my-auto flex flex-col gap-4 py-6">
        <CircleAlert aria-hidden="true" className="size-10 text-destructive" />
        <h1 className="text-display-lg-mobile text-balance">
          {t(`${state}.title`)}
        </h1>
        <p className="text-pretty text-muted-foreground">
          {t(`${state}.description`)}
        </p>
        <p className="rounded-md border border-border bg-muted p-3 text-label-md text-muted-foreground">
          {t("askForNewLink")}
        </p>
      </section>

      <footer className="pt-3">
        <Link
          href={loginPath}
          // cn resuelve el borde transparente de la base frente al del estilo outline
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "w-full",
          )}
        >
          {t("goToLogin")}
        </Link>
      </footer>
    </div>
  );
}
