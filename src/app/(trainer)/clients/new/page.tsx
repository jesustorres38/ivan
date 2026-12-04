import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { saveClientAction } from "../actions";
import { ClientForm } from "../client-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ClientForm");
  return { title: `${t("title.create")} · ivanbcn` };
}

/** Nuevo cliente. El layout de (trainer) exige el rol, y la acción lo vuelve a comprobar. */
export default function NewClientPage() {
  return (
    <ClientForm
      mode="create"
      action={saveClientAction.bind(null, null)}
      defaultValues={{ name: "", email: "", level: "beginner", goal: "" }}
    />
  );
}
