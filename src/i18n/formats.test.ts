import { createFormatter } from "next-intl";
import { describe, expect, it } from "vitest";

import { dateOnly, formats } from "./formats";

function formatterFor(locale: "es" | "en", timeZone = "Europe/Madrid") {
  return createFormatter({ locale, formats, timeZone });
}

describe("formatos de fecha", () => {
  it("escriben el día según el idioma", () => {
    const day = dateOnly("2026-12-04");
    expect(formatterFor("es").dateTime(day, "day")).toBe("4 dic 2026");
    expect(formatterFor("en").dateTime(day, "day")).toBe("Dec 4, 2026");
    expect(formatterFor("es").dateTime(day, "dayNoYear")).toBe("4 dic");
    expect(formatterFor("en").dateTime(day, "dayNoYear")).toBe("Dec 4");
  });

  it("un día sin hora no cambia de día con la zona horaria", () => {
    const day = dateOnly("2026-01-01");
    for (const timeZone of [
      "Pacific/Honolulu",
      "Europe/Madrid",
      "Asia/Tokyo",
    ]) {
      expect(formatterFor("es", timeZone).dateTime(day, "day")).toBe(
        "1 ene 2026",
      );
    }
  });

  it("un instante se muestra en la hora del gimnasio, en el formato del idioma", () => {
    // 23:30 UTC del 4 de diciembre = 00:30 del 5 en Madrid
    const instant = new Date("2026-12-04T23:30:00Z");
    const utcServer = (locale: "es" | "en") =>
      formatterFor(locale, "UTC").dateTime(instant, "instantDateTime");
    expect(utcServer("es")).toBe("5 dic, 00:30");
    // El espacio antes de AM depende de la versión de ICU (normal o estrecho)
    expect(utcServer("en")).toMatch(/^Dec 5, 12:30\sAM$/);
    expect(formatterFor("es", "UTC").dateTime(instant, "instantDay")).toBe(
      "5 dic 2026",
    );
  });
});
