import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LegalPage } from "@/components/legal/legal-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal");
  return { title: `${t("privacy.title")} · ivanbcn` };
}

/** Pública y sin sesión: se enlaza desde el login (F6-05, #83). */
export default function PrivacyPage() {
  return <LegalPage page="privacy" />;
}
