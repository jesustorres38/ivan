// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { redirectTo } from "./redirect";

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

const getLocale = vi.fn();
vi.mock("next-intl/server", () => ({ getLocale: () => getLocale() }));

beforeEach(() => {
  getLocale.mockReset();
});

describe("redirectTo", () => {
  it.each([
    ["es", "/clients?status=archived", "/es/clients?status=archived"],
    ["en", "/login", "/en/login"],
    ["en", "/", "/en"],
  ])("en %s, %s lleva a %s", async (locale, path, expected) => {
    getLocale.mockResolvedValue(locale);

    await expect(redirectTo(path)).rejects.toThrow(`REDIRECT:${expected}`);
  });
});
