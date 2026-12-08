import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";

import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { getClientAccess } from "@/lib/clients/access";
import { appTimeZone } from "@/lib/clients/last-session";
import { createClient } from "@/lib/supabase/server";
import { clientPath, editClientPath } from "@/lib/trainer/routes";
import { cn } from "@/lib/utils";

import { AccessBadge } from "../../access-badge";

import {
  createInviteAction,
  createRecoveryAction,
  revokeInviteAction,
} from "./actions";
import { InvitePanel } from "./invite-panel";
import { RecoveryPanel } from "./recovery-panel";
import { RevokeInviteButton } from "./revoke-invite-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ClientAccess");
  return { title: `${t("title")} · ivanbcn` };
}

/**
 * Acceso a la app de un cliente (diseño: docs/designs/10-acceso-del-cliente): su estado y, para
 * compartir por WhatsApp, la invitación (se puede generar de nuevo o anular) o, si ya tiene
 * cuenta, el enlace de recuperación de contraseña. Uno que no existe o es de otro entrenador da 404.
 */
export default async function ClientAccessPage({
  params,
}: PageProps<"/[locale]/clients/[clientId]/access">) {
  const { clientId } = await params;
  if (!z.uuid().safeParse(clientId).success) notFound();

  const trainer = await requireRole("trainer");
  const [client, t, format] = await Promise.all([
    getClientAccess(await createClient(), trainer.id, clientId),
    getTranslations("ClientAccess"),
    getFormatter(),
  ]);
  if (!client) notFound();

  const { invite } = client;
  function date(value: string) {
    return format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: appTimeZone,
    });
  }
  /** Con hora: el enlace de recuperación dura solo 24 horas. */
  function dateTime(value: string) {
    return format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: appTimeZone,
    });
  }
  /** Qué pasó con su última invitación: pendiente, caducada, aceptada o anulada. */
  const inviteStatus = !invite
    ? null
    : invite.state === "pending"
      ? t("invite.pending", { date: date(invite.expiresAt) })
      : invite.state === "expired"
        ? t("invite.expired", { date: date(invite.expiresAt) })
        : invite.state === "used" && invite.usedAt
          ? t("invite.used", { date: date(invite.usedAt) })
          : invite.state === "revoked"
            ? t("invite.revoked")
            : null;
  const pendingInviteId = invite?.state === "pending" ? invite.id : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
          <Link
            href={clientPath(clientId)}
            aria-label={t("back", { name: client.name })}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="font-heading text-headline-md tracking-tight">
              {t("title")}
            </h1>
            <p className="truncate text-label-sm text-muted-foreground">
              {client.name}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-4">
        <section
          aria-labelledby="access-status"
          className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="access-status" className="text-label-lg">
              {t("status")}
            </h2>
            <AccessBadge access={client.access}>
              {t(`access.${client.access}`)}
            </AccessBadge>
          </div>
          {inviteStatus ? (
            <p className="text-label-md text-muted-foreground">
              {inviteStatus}
            </p>
          ) : null}
          {client.access === "active" ? (
            <p className="text-muted-foreground">{t("active")}</p>
          ) : null}
        </section>

        {client.access === "active" ? (
          <section
            aria-labelledby="recovery-title"
            className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
          >
            <div className="flex flex-col gap-1">
              <h2 id="recovery-title" className="text-title-md">
                {t("recoveryTitle")}
              </h2>
              <p className="text-muted-foreground">{t("recoveryHint")}</p>
            </div>
            {client.recoveryExpiresAt ? (
              <p className="text-label-md text-muted-foreground">
                {t("recoveryPending", {
                  date: dateTime(client.recoveryExpiresAt),
                })}
              </p>
            ) : null}
            <RecoveryPanel
              clientName={client.name}
              hasPending={client.recoveryExpiresAt !== null}
              action={createRecoveryAction.bind(null, clientId)}
            />
          </section>
        ) : (
          <section
            aria-labelledby="invite-title"
            className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
          >
            <div className="flex flex-col gap-1">
              <h2 id="invite-title" className="text-title-md">
                {t("inviteTitle")}
              </h2>
              <p className="text-muted-foreground">{t("inviteHint")}</p>
            </div>
            {client.status !== "active" ? (
              <p className="rounded-lg bg-muted px-4 py-3">{t("archived")}</p>
            ) : !client.email ? (
              <>
                <p className="rounded-lg bg-muted px-4 py-3">
                  {t("emailRequired")}
                </p>
                <Link
                  href={editClientPath(clientId)}
                  className={cn(buttonVariants({ size: "lg" }), "w-full")}
                >
                  {t("addEmail")}
                </Link>
              </>
            ) : (
              <>
                {client.access === "none" ? null : (
                  <p className="text-label-md text-muted-foreground">
                    {t("regenerateHint")}
                  </p>
                )}
                <InvitePanel
                  clientName={client.name}
                  hasPrevious={client.access !== "none"}
                  pendingInviteId={pendingInviteId}
                  action={createInviteAction.bind(null, clientId)}
                />
                {pendingInviteId ? (
                  <RevokeInviteButton
                    action={revokeInviteAction.bind(null, clientId)}
                  />
                ) : null}
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
