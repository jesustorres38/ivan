import { describe, expect, it } from "vitest";

import { noteSchema } from "./schema";

function error(body: string) {
  const result = noteSchema.safeParse({ body });
  return result.success ? null : result.error.issues[0].message;
}

describe("noteSchema", () => {
  it("guarda el texto sin espacios de más", () => {
    expect(noteSchema.parse({ body: "  Estira al acabar \n" })).toEqual({
      body: "Estira al acabar",
    });
  });

  it("no acepta una nota vacía", () => {
    expect(error("")).toBe("bodyRequired");
    expect(error("   \n ")).toBe("bodyRequired");
  });

  it("acepta hasta 5000 caracteres", () => {
    expect(error("a".repeat(5000))).toBeNull();
    expect(error("a".repeat(5001))).toBe("bodyTooLong");
  });
});
