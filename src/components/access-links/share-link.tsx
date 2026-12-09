"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Props = {
  url: string;
  /** Mensaje con el enlace para WhatsApp, ya en el idioma del destinatario. */
  message: string;
  /** Explica de qué es el enlace y para quién (p. ej. "Enlace de alta de Marta Ruiz"). */
  title: string;
  /** Cuándo caduca, en texto (p. ej. "Caduca en 7 días"). */
  expiry: string;
};

/**
 * Enlace de acceso recién generado, con los botones Copiar y WhatsApp. El token no se guarda,
 * así que esta es la única vez que se puede ver: si se pierde, hay que generar otro.
 */
export function ShareLink({ url, message, title, expiry }: Props) {
  const t = useTranslations("ShareLink");
  const id = useId();
  const [copied, setCopied] = useState<boolean | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Lleva el foco al enlace nuevo: aparece lejos del botón que lo ha generado.
  useEffect(() => {
    panelRef.current?.focus();
  }, [url]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      role="group"
      className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-surface-container-low p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex flex-col gap-1">
        <p id={`${id}-title`} className="font-semibold">
          {title}
        </p>
        <p className="text-label-sm text-muted-foreground">
          {t("notice", { expiry })}
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-url`}>{t("link")}</Label>
        <Input
          id={`${id}-url`}
          value={url}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
          className="font-mono text-label-sm"
        />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="button" variant="outline" onClick={copy}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? t("copied") : t("copy")}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants(), "w-full")}
        >
          <MessageCircle aria-hidden="true" />
          {t("whatsapp")}
          <span className="sr-only">{t("opensInNewTab")}</span>
        </a>
      </div>

      <p role="status" className="text-label-sm empty:hidden">
        {copied === true ? t("copiedStatus") : null}
        {copied === false ? (
          <span className="text-destructive">{t("copyFailed")}</span>
        ) : null}
      </p>
    </div>
  );
}
