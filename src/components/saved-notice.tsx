"use client";

import { CircleCheck, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/**
 * Aviso de confirmación al volver tras guardar (p. ej. "Sesión de Lucía guardada" en la lista o
 * "Contraseña cambiada" en Ajustes).
 * Viene de un parámetro de la URL, que se quita al mostrarlo: al recargar o volver atrás no sale.
 */
export function SavedNotice({
  message,
  param,
}: {
  message: string;
  /** Parámetro de la URL que lo ha traído. */
  param: string;
}) {
  const t = useTranslations("SavedNotice");
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
  }, [param]);

  return (
    <div role="status">
      {visible ? (
        <div className="flex items-center gap-3 rounded-lg bg-success-container py-1 pr-1 pl-4 text-on-success-container">
          <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
          <p className="flex-1 text-label-lg">{message}</p>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("dismiss")}
            onClick={() => setVisible(false)}
            className="hover:bg-on-success-container/10 hover:text-on-success-container"
          >
            <X aria-hidden="true" className="size-5" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
