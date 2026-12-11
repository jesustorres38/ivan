// @vitest-environment node
import { existsSync } from "node:fs";
import path from "node:path";

import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import es from "../../messages/es.json";

import manifest from "./manifest";

vi.mock("next-intl/server", () => ({
  getTranslations: async ({ namespace }: { namespace: "Metadata" }) =>
    createTranslator({ locale: "es", messages: es, namespace }),
}));

describe("manifest", () => {
  it("abre la app a pantalla completa desde la raíz", async () => {
    const result = await manifest();

    expect(result).toMatchObject({
      name: "ivanbcn",
      short_name: "ivanbcn",
      description: es.Metadata.description,
      start_url: "/",
      scope: "/",
      display: "standalone",
      theme_color: "#0037b0",
      background_color: "#f7f9fb",
    });
  });

  it("tiene los iconos que pide Android para instalarla: 192, 512 y maskable", async () => {
    const { icons = [] } = await manifest();

    expect(icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sizes: "192x192", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "any" }),
        expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
      ]),
    );
  });

  it("enlaza iconos que existen en public/", async () => {
    const { icons = [] } = await manifest();

    for (const icon of icons) {
      expect(existsSync(path.join("public", icon.src))).toBe(true);
    }
  });
});
