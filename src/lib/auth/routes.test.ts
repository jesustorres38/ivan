import { describe, expect, it } from "vitest";

import { isPublicPath } from "./routes";

describe("isPublicPath", () => {
  it.each(["/", "/login", "/login/", "/access/token"])(
    "%s es pública",
    (path) => {
      expect(isPublicPath(path)).toBe(true);
    },
  );

  it.each([
    "/clients",
    "/clients/123",
    "/home",
    "/admin",
    "/loginx",
    "/accessx",
    "/otra",
  ])("%s exige sesión", (path) => {
    expect(isPublicPath(path)).toBe(false);
  });
});
