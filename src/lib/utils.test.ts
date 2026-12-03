import { describe, expect, it } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
  it("conserva los tamaños de texto del design system junto a un color", () => {
    expect(cn("text-label-lg", "text-primary-foreground")).toBe(
      "text-label-lg text-primary-foreground",
    );
  });

  it("resuelve conflictos entre tamaños de texto", () => {
    expect(cn("text-sm", "text-label-lg")).toBe("text-label-lg");
    expect(cn("text-body-md", "text-headline-md")).toBe("text-headline-md");
  });
});
