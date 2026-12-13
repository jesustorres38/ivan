"use client";

import { Smartphone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  detectInstallPlatform,
  installNoticeDismissedKey,
  isRunningInstalled,
  type InstallPlatform,
} from "@/lib/pwa/platform";

import { InstallInstructions } from "./install-instructions";

/** Evento de Chrome (Android) que permite abrir su diálogo de instalar desde un botón. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const changeEvent = "ivanbcn:install-notice";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

function wasDismissed() {
  try {
    return localStorage.getItem(installNoticeDismissedKey) !== null;
  } catch {
    // Sin localStorage (p. ej. bloqueado): mejor no insistir en cada visita
    return true;
  }
}

/** El móvil al que hay que explicarle cómo instalarla, o null si no hay que mostrar el aviso. */
function getPlatform(): InstallPlatform | null {
  if (wasDismissed() || isRunningInstalled(window)) return null;
  return detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints);
}

function dismiss() {
  try {
    localStorage.setItem(installNoticeDismissedKey, new Date().toISOString());
  } catch {
    // Si no se puede guardar, al menos se oculta ahora
  }
  window.dispatchEvent(new Event(changeEvent));
}

/**
 * Aviso de inicio para instalar la app (F5-07). Solo en el móvil, nunca si ya está instalada, y se
 * muestra hasta que se cierra o se instala: después no vuelve a salir en ese navegador.
 *
 * En el servidor no se sabe qué móvil es ni si ya se cerró: no se pinta nada hasta llegar al
 * navegador. En Android, si Chrome lo permite, el botón "Instalar" abre su diálogo directamente.
 */
export function InstallNotice() {
  const t = useTranslations("InstallApp");
  const titleId = useId();
  const platform = useSyncExternalStore(subscribe, getPlatform, () => null);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    function onBeforeInstallPrompt(event: Event) {
      // Se guarda para abrirlo con el botón en vez de con el aviso propio de Chrome
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", dismiss);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", dismiss);
    };
  }, []);

  if (!platform) return null;

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (outcome === "accepted") dismiss();
  }

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
    >
      <div className="flex items-start gap-3">
        <Smartphone
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-primary"
        />
        <div className="flex flex-1 flex-col gap-1">
          <h2 id={titleId} className="text-title-md">
            {t("notice.title")}
          </h2>
          <p className="text-muted-foreground">{t("notice.description")}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("notice.dismiss")}
          onClick={dismiss}
          className="-mt-2 -mr-2"
        >
          <X aria-hidden="true" className="size-5" />
        </Button>
      </div>

      {platform === "android" && installPrompt ? (
        <Button onClick={install} className="w-full">
          {t("notice.install")}
        </Button>
      ) : (
        <InstallInstructions platforms={[platform]} />
      )}
    </section>
  );
}
