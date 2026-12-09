import { describe, expect, it } from "vitest";

import { changePasswordSchema, newPasswordSchema } from "./schema";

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

describe("changePasswordSchema", () => {
  function changeErrorOf(
    currentPassword: string,
    password: string,
    confirmPassword = password,
  ) {
    const result = changePasswordSchema.safeParse({
      currentPassword,
      password,
      confirmPassword,
    });
    return result.success ? null : result.error.issues[0].message;
  }

  it("acepta la actual y una nueva válida que coincide", () => {
    expect(changeErrorOf("la-de-antes", "doce-caracts")).toBeNull();
  });

  it("pide la contraseña actual", () => {
    expect(changeErrorOf("", "doce-caracts")).toBe("currentRequired");
  });

  it("aplica a la nueva las mismas reglas que al crearla", () => {
    expect(changeErrorOf("la-de-antes", "once-caract")).toBe("tooShort");
    expect(changeErrorOf("la-de-antes", "a".repeat(73))).toBe("tooLong");
    expect(changeErrorOf("la-de-antes", "doce-caracts", "otra-cosa-xx")).toBe(
      "mismatch",
    );
  });
});
