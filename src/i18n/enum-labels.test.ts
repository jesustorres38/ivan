import { describe, expect, it } from "vitest";

import { Constants } from "@/lib/supabase/database.types";

import en from "../../messages/en.json";
import es from "../../messages/es.json";
import { locales } from "./routing";

/**
 * Los valores enumerados se guardan como códigos en inglés (technique, beginner…) y nunca se
 * muestran tal cual: la interfaz usa su traducción. Si una migración añade un valor a un enum, este
 * test falla hasta que se traduzca en todos los idiomas (los tipos se regeneran con pnpm db:types).
 */
const enums = Constants.public.Enums;

/** Dónde se traduce cada enum que llega a la interfaz. */
const translatedIn: Record<string, readonly string[]> = {
  SessionType: enums.session_type,
  ClientLevel: enums.client_level,
  "Clients.status": enums.client_status,
  "Clients.noClients": enums.client_status,
  "AdminTrainers.linkTitle": enums.invitation_type,
  "AdminTrainers.expiry": enums.invitation_type,
  "AdminTrainers.share": enums.invitation_type,
  "ClientAccess.share": enums.invitation_type,
  "ClientAccess.invite": enums.invitation_status,
};

const messages: Record<string, object> = { es, en };

function namespace(locale: string, path: string): Record<string, unknown> {
  return path
    .split(".")
    .reduce<unknown>(
      (node, key) => (node as Record<string, unknown> | undefined)?.[key],
      messages[locale],
    ) as Record<string, unknown>;
}

describe("valores enumerados de la base de datos", () => {
  describe.each(locales)("%s", (locale) => {
    it.each(Object.entries(translatedIn))(
      "%s tiene un texto para cada código",
      (path, codes) => {
        const texts = namespace(locale, path);
        const missing = codes.filter(
          (code) => typeof texts?.[code] !== "string" || texts[code] === "",
        );
        expect(missing).toEqual([]);
      },
    );
  });
});
