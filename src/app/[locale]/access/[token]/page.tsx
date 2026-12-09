import { ShieldCheck, UserCheck } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";

import { BrandMark } from "@/components/brand/brand-mark";
import { findAccessLink, type AccessLink } from "@/lib/access-links/service";
import { isWellFormedToken } from "@/lib/access-links/token";
import { findInvitedClient } from "@/lib/clients/account";
import { createAdminClient } from "@/lib/supabase/admin";

import { setPassword, type LinkProblem } from "./actions";
import { LinkProblemMessage } from "./link-problem";
import { SetPasswordForm } from "./set-password-form";

// Depende del enlace y de la hora (caducidad): siempre se resuelve al recibir la petición.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AccessLink");
  // La URL lleva un token personal: que no la indexe ningún buscador.
  return { title: `${t("pageTitle")} · ivanbcn`, robots: { index: false } };
}

type LinkView =
  | { kind: "problem"; state: LinkProblem }
  | {
      kind: "form";
      link: AccessLink;
      /** Su nombre y, si es un cliente, el de su entrenador. */
      invitee: { name: string; trainerName?: string };
    };

async function loadLink(token: string): Promise<LinkView> {
  // Lo que no puede ser un token ni se consulta.
  if (!isWellFormedToken(token)) return { kind: "problem", state: "invalid" };

  await connection();
  const admin = createAdminClient();
  const lookup = await findAccessLink(admin, token);
  if (lookup.state !== "valid") return { kind: "problem", state: lookup.state };

  const { link } = lookup;

  // Invitación de un cliente sin cuenta: se crea al aceptar (F4-03)
  if (!link.userId) {
    const client = await findInvitedClient(admin, link);
    if (!client) return { kind: "problem", state: "invalid" };
    return {
      kind: "form",
      link,
      invitee: { name: client.name, trainerName: client.trainerName },
    };
  }

  // Alta de entrenador o recuperación: la cuenta ya existe
  const { data: profile } = await admin
    .from("profiles")
    .select("display_name")
    .eq("id", link.userId)
    .maybeSingle();
  if (!profile) return { kind: "problem", state: "invalid" };

  return { kind: "form", link, invitee: { name: profile.display_name } };
}

/**
 * Página de un enlace de acceso: alta de cliente o de entrenador (diseño 03) o recuperación (diseño
 * 02). Se abre sin sesión; solo quien tiene el enlace puede crear la contraseña de esa cuenta.
 */
export default async function AccessLinkPage({
  params,
}: PageProps<"/[locale]/access/[token]">) {
  const { token } = await params;
  const t = await getTranslations("AccessLink");
  const view = await loadLink(token);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <BrandMark withName />
        {view.kind === "form" && view.link.type === "invite" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2 py-1 text-label-sm text-on-success-container">
            <UserCheck aria-hidden="true" className="size-4" />
            {t("invite.badge")}
          </span>
        ) : null}
        {view.kind === "form" && view.link.type === "recovery" ? (
          <span className="inline-flex items-center gap-1 rounded-sm bg-surface-container px-2 py-1 text-label-sm text-on-surface-variant">
            <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
            {t("recovery.badge")}
          </span>
        ) : null}
      </header>

      <main className="flex flex-1 flex-col">
        {view.kind === "problem" ? (
          <LinkProblemMessage state={view.state} />
        ) : (
          <SetPasswordForm
            type={view.link.type}
            email={view.link.email}
            action={setPassword.bind(null, token)}
            heading={
              <section className="flex flex-col gap-2">
                <h1 className="text-display-lg-mobile text-balance">
                  {view.link.type === "invite"
                    ? t("invite.title", { name: view.invitee.name })
                    : t("recovery.title")}
                </h1>
                <p className="text-pretty text-muted-foreground">
                  {view.link.type === "recovery"
                    ? t("recovery.description")
                    : view.invitee.trainerName
                      ? t.rich("invite.clientDescription", {
                          trainer: view.invitee.trainerName,
                          strong: (chunks) => (
                            <strong className="font-semibold text-foreground">
                              {chunks}
                            </strong>
                          ),
                        })
                      : t("invite.trainerDescription")}
                </p>
              </section>
            }
          />
        )}
      </main>
    </div>
  );
}
