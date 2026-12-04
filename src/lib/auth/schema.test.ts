import { describe, expect, it } from "vitest";

import { newPasswordSchema } from "./schema";

function errorOf(password: string, confirmPassword = password) {
  const result = newPasswordSchema.safeParse({ password, confirmPassword });
  return result.success ? null : result.error.issues[0].message;
}

describe("newPasswordSchema", () => {
  it("acepta 12 caracteres o más que coinciden", () => {
    expect(errorOf("doce-caracts")).toBeNull();
    expect(errorOf("una frase larga y fácil de recordar")).toBeNull();
  });

  it("exige al menos 12 caracteres", () => {
    expect(errorOf("once-caract")).toBe("tooShort");
  });

  it("exige que las dos contraseñas coincidan", () => {
    expect(errorOf("doce-caracts", "doce-caractS")).toBe("mismatch");
  });

  it("rechaza más de 72 bytes, el límite de bcrypt", () => {
    expect(errorOf("a".repeat(72))).toBeNull();
    expect(errorOf("a".repeat(73))).toBe("tooLong");
    // 37 eñes son 37 caracteres pero 74 bytes
    expect(errorOf("ñ".repeat(37))).toBe("tooLong");
  });
});
