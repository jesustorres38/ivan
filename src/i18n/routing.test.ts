import { describe, expect, it } from "vitest";

import { localizePath, splitLocale, toLocale } from "./routing";

describe("toLocale", () => {
  it.each(["es", "en"])("acepta %s", (locale) => {
    expect(toLocale(locale)).toBe(locale);
  });

  it.each([null, undefined, "", "fr", "ES"])(
    "con %s usa el español",
    (value) => {
      expect(toLocale(value)).toBe("es");
    },
  );
});

describe("localizePath", () => {
  it.each([
    ["es", "/", "/es"],
    ["en", "/login", "/en/login"],
    ["en", "/clients/1?tab=notes", "/en/clients/1?tab=notes"],
    ["es", "/?x=1", "/es?x=1"],
  ] as const)("%s + %s → %s", (locale, path, expected) => {
    expect(localizePath(locale, path)).toBe(expected);
  });
});

describe("splitLocale", () => {
  it.each([
    ["/es", "es", "/"],
    ["/en/clients/1", "en", "/clients/1"],
    ["/es/login/", "es", "/login/"],
  ])("%s → %s y %s", (pathname, locale, path) => {
    expect(splitLocale(pathname)).toEqual({ locale, path });
  });

  it.each(["/", "/login", "/fr/clients", "/esx"])(
    "%s no lleva idioma",
    (pathname) => {
      expect(splitLocale(pathname)).toEqual({ locale: null, path: pathname });
    },
  );
});
