import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { z } from "zod";

import { SessionDetailBody } from "@/components/sessions/session-detail-body";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { clientHomePath } from "@/lib/client/routes";
import { getSessionFormat } from "@/lib/sessions/format";
import {
  getClientSessionDetail,
  type SessionDetail,
} from "@/lib/sessions/save";
import { createClient } from "@/lib/supabase/server";

/** Lo comparten la página y el título: con cache() se consulta una sola vez por petición. */
const loadSession = cache(async (sessionId: string): Promise<SessionDetail> => {
  if (!z.uuid().safeParse(sessionId).success) notFound();
  const profile = await requireRole("client");
  const session = await getClientSessionDetail(
    await createClient(),
    profile.id,
    sessionId,
  );
  if (!session) notFound();
  return session;
});

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/home/sessions/[sessionId]">): Promise<Metadata> {
  const { sessionId } = await params;
  const [session, t, { longDayText }] = await Promise.all([
    loadSession(sessionId),
    getTranslations("SessionDetail"),
    getSessionFormat(),
  ]);
  return {
    title: `${t("title")} · ${longDayText(session.date)} · ivanbcn`,
  };
}

/**
 * Detalle de una sesión para el cliente (diseño: docs/designs/07-detalle-de-sesion), en solo
 * lectura: todos sus campos y la nota de su entrenador, sin editar ni borrar. Una que no es suya
 * da 404.
 */
export default async function ClientSessionPage({
  params,
}: PageProps<"/[locale]/home/sessions/[sessionId]">) {
  const { sessionId } = await params;
  const [session, t, { longDayText }] = await Promise.all([
    loadSession(sessionId),
    getTranslations("SessionDetail"),
    getSessionFormat(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            href={clientHomePath}
            aria-label={t("backHome")}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="font-heading text-headline-md tracking-tight">
              {t("title")}
            </h1>
            <p className="text-label-md text-muted-foreground">
              <time dateTime={session.date}>{longDayText(session.date)}</time>
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-4">
        <SessionDetailBody session={session} noteTitle={t("clientNote")} />
      </main>
    </div>
  );
}
