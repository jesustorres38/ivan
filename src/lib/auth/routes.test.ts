import { describe, expect, it } from "vitest";

import { isPublicPath } from "./routes";

describe("isPublicPath", () => {
  it.each(["/", "/login", "/login/"])("%s es pública", (path) => {
    expect(isPublicPath(path)).toBe(true);
  });

  it.each(["/clients", "/clients/123", "/home", "/admin", "/loginx", "/otra"])(
    "%s exige sesión",
    (path) => {
      expect(isPublicPath(path)).toBe(false);
    },
  );
});
