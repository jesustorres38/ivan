import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { getClientForEdit } from "@/lib/clients/save";
import { createClient } from "@/lib/supabase/server";
import { clientPath } from "@/lib/trainer/routes";

import {
  deleteClientAction,
  saveClientAction,
  setClientStatusAction,
} from "../../actions";
import { ClientForm } from "../../client-form";

import { ClientStatusSection } from "./client-status-section";
import { DeleteClientSection } from "./delete-client-section";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ClientForm");
  return { title: `${t("title.edit")} · ivanbcn` };
}

/** Editar cliente. Uno que no existe o es de otro entrenador da 404, sin decir cuál de las dos. */
export default async function EditClientPage({
  params,
}: PageProps<"/[locale]/clients/[clientId]/edit">) {
  const { clientId } = await params;
  if (!z.uuid().safeParse(clientId).success) notFound();

  const trainer = await requireRole("trainer");
  const client = await getClientForEdit(
    await createClient(),
    trainer.id,
    clientId,
  );
  if (!client) notFound();

  return (
    <ClientForm
      mode="edit"
      action={saveClientAction.bind(null, client.id)}
      closeHref={clientPath(client.id)}
      defaultValues={{
        name: client.name,
        email: client.email ?? "",
        level: client.level,
        goal: client.goal ?? "",
      }}
    >
      <ClientStatusSection
        status={client.status}
        action={setClientStatusAction.bind(
          null,
          client.id,
          client.status === "active" ? "archived" : "active",
        )}
      />
      <DeleteClientSection
        name={client.name}
        hasAccount={client.user_id !== null}
        action={deleteClientAction.bind(null, client.id)}
      />
    </ClientForm>
  );
}
