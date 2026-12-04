"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";

export type ClientDetailTab = "history" | "notes";

type Props = {
  /** Pestaña al entrar: viene de ?tab=notes (p. ej. al volver de una nota). */
  initialTab: ClientDetailTab;
  sessionCount: number;
  noteCount: number;
  history: ReactNode;
  notes: ReactNode;
};

/** Pestañas Historial y Notas del detalle del cliente. El contenido llega ya pintado del servidor. */
export function ClientDetailTabs({
  initialTab,
  sessionCount,
  noteCount,
  history,
  notes,
}: Props) {
  const t = useTranslations("ClientDetail");

  return (
    <Tabs
      defaultValue={initialTab}
      onValueChange={(value: ClientDetailTab) => {
        // En la URL, para que al volver atrás se vea la misma pestaña
        const url = new URL(window.location.href);
        if (value === "notes") url.searchParams.set("tab", "notes");
        else url.searchParams.delete("tab");
        window.history.replaceState(null, "", url);
      }}
    >
      <TabsList aria-label={t("tabs.label")} className="md:max-w-sm">
        <TabsTab value="history">
          {t("tabs.history", { count: sessionCount })}
        </TabsTab>
        <TabsTab value="notes">{t("tabs.notes", { count: noteCount })}</TabsTab>
      </TabsList>
      <TabsPanel value="history">{history}</TabsPanel>
      <TabsPanel value="notes">{notes}</TabsPanel>
    </Tabs>
  );
}
