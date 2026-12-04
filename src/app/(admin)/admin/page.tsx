import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";

import { BrandMark } from "@/components/brand/brand-mark";
import { Button } from "@/components/ui/button";
import { listTrainers } from "@/lib/admin/trainers";
import { signOut } from "@/lib/auth/sign-out";
import { createAdminClient } from "@/lib/supabase/admin";

import { CreateTrainerForm } from "./create-trainer-form";
import { TrainerRow } from "./trainer-row";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdminTrainers");
  return { title: `${t("title")} · ivanbcn` };
}

/**
 * Administración (diseño: docs/designs/13-administracion). El layout de (admin) ya exige el rol
 * admin, y cada acción lo vuelve a comprobar.
 */
export default async function AdminPage() {
  await connection();
  const t = await getTranslations("AdminTrainers");
  const trainers = await listTrainers(createAdminClient());
  const activeCount = trainers.filter(
    (trainer) => trainer.access === "active",
  ).length;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <BrandMark />
            <span className="font-heading text-headline-md tracking-tight uppercase">
              ivanbcn · {t("admin")}
            </span>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline">
              <LogOut aria-hidden="true" />
              {t("signOut")}
            </Button>
          </form>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
        <h1 className="sr-only">{t("title")}</h1>

        <section
          aria-labelledby="create-trainer"
          className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
        >
          <h2 id="create-trainer" className="font-heading text-headline-md">
            {t("createTitle")}
          </h2>
          <CreateTrainerForm />
        </section>

        <section
          aria-labelledby="trainers"
          className="overflow-hidden rounded-lg border border-border bg-card"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 id="trainers" className="text-title-md">
              {t("listTitle")}
            </h2>
            <span className="text-label-sm text-muted-foreground tabular-nums">
              {t("activeCount", { count: activeCount })}
            </span>
          </div>

          {trainers.length === 0 ? (
            <p className="px-4 py-6 text-muted-foreground">{t("empty")}</p>
          ) : (
            <>
              <div
                aria-hidden="true"
                className="hidden grid-cols-[1fr_1.4fr_0.8fr_14rem] gap-x-4 border-b border-border bg-muted px-4 py-3 text-label-md text-muted-foreground md:grid"
              >
                <span>{t("columns.trainer")}</span>
                <span>{t("columns.email")}</span>
                <span>{t("columns.status")}</span>
                <span className="text-right">{t("columns.link")}</span>
              </div>
              <ul>
                {trainers.map((trainer) => (
                  <TrainerRow key={trainer.id} trainer={trainer} />
                ))}
              </ul>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
