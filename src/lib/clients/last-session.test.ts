import { describe, expect, it } from "vitest";

import { describeLastSession, todayIn } from "./last-session";

describe("todayIn", () => {
  it("da el día de la zona horaria, no el de UTC", () => {
    // 23:30 UTC del 3 de diciembre = 00:30 del 4 en Madrid
    const now = new Date("2026-12-03T23:30:00Z");
    expect(todayIn("Europe/Madrid", now)).toBe("2026-12-04");
    expect(todayIn("UTC", now)).toBe("2026-12-03");
  });
});

describe("describeLastSession", () => {
  const today = "2026-12-04";

  it("sin sesiones", () => {
    expect(describeLastSession(null, today)).toEqual({ kind: "none" });
  });

  it("hoy y ayer", () => {
    expect(describeLastSession("2026-12-04", today)).toEqual({ kind: "today" });
    expect(describeLastSession("2026-12-03", today)).toEqual({
      kind: "yesterday",
    });
  });

  it("ayer también al cambiar de mes y de año", () => {
    expect(describeLastSession("2026-11-30", "2026-12-01")).toEqual({
      kind: "yesterday",
    });
    expect(describeLastSession("2026-12-31", "2027-01-01")).toEqual({
      kind: "yesterday",
    });
  });

  it("una fecha anterior, con el año solo si no es el actual", () => {
    expect(describeLastSession("2026-11-24", today)).toEqual({
      kind: "date",
      date: new Date("2026-11-24T00:00:00Z"),
      withYear: false,
    });
    expect(describeLastSession("2025-12-20", today)).toMatchObject({
      kind: "date",
      withYear: true,
    });
  });
});
