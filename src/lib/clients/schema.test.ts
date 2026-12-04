import { describe, expect, it } from "vitest";

import { clientFieldErrors, clientSchema } from "./schema";

const valid = {
  name: "  Elena Morales ",
  email: " Elena@Correo.ES ",
  level: "intermediate",
  goal: " Mejorar la guardia ",
};

describe("clientSchema", () => {
  it("limpia los datos: sin espacios y el email en minúsculas", () => {
    expect(clientSchema.parse(valid)).toEqual({
      name: "Elena Morales",
      email: "elena@correo.es",
      level: "intermediate",
      goal: "Mejorar la guardia",
    });
  });

  it("el email y el objetivo vacíos se guardan como null", () => {
    expect(
      clientSchema.parse({ ...valid, email: "  ", goal: "" }),
    ).toMatchObject({ email: null, goal: null });
  });

  it("da un código de error por campo", () => {
    const result = clientSchema.safeParse({
      name: "   ",
      email: "no-es-un-email",
      level: "experto",
      goal: "x".repeat(501),
    });
    expect(result.success).toBe(false);
    expect(clientFieldErrors(result.error!)).toEqual({
      name: "nameRequired",
      email: "emailInvalid",
      level: "levelInvalid",
      goal: "goalTooLong",
    });
  });

  it("respeta los límites de la tabla", () => {
    const result = clientSchema.safeParse({ ...valid, name: "x".repeat(101) });
    expect(clientFieldErrors(result.error!)).toEqual({ name: "nameTooLong" });
    expect(
      clientSchema.safeParse({ ...valid, name: "x".repeat(100) }).success,
    ).toBe(true);
  });
});
